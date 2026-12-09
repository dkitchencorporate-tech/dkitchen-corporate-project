import 'server-only';
import { comoAprovisionamiento } from '@/lib/db';
import { LICENCIA } from '@/lib/pricing-config';
import { enCuenta, stripe, tipoIva, type ObjetoStripe } from '@/lib/payments/stripe';
import { enviarCorreoInterno, enviarCorreoCliente, escaparHtml } from '@/lib/email';

/**
 * Tarifa de uso de la Plataforma (contrato de licencia v3, cláusula 5 · 0136, 09/12/2026).
 * - Base: lo que el licenciado ha COBRADO (facturas pagadas en su cuenta Stripe) de productos de DKitchen,
 *   SIN IVA y antes de las comisiones de su pasarela (5.1). Lo no cobrado no devenga nada (5.4).
 * - Los meses incluidos de Signature (5.2) no generan factura: no suman.
 * - Factura de DKitchen al licenciado (con IVA, porque es un servicio) entre el 1 y el 5 del mes
 *   siguiente, cargada en la tarjeta que tiene domiciliada (5.3). Detalle siempre en su Central.
 */

export type Categoria = 'signatureQr' | 'marcas' | 'experienceAuditoria';
export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  signatureQr: 'Signature y Carta QR',
  marcas: 'Marcas de comida a domicilio',
  experienceAuditoria: 'Experience y Auditoría',
};

/** Producto de la factura (metadata «producto») → categoría de la cláusula 5.1. null = no es de DKitchen. */
export function categoriaDe(producto: string | undefined): Categoria | null {
  const p = String(producto ?? '');
  if (!p || p === 'licencia' || p === 'licencia-pro' || p === 'tarifa-uso') return null;
  if (p === 'experience' || p === 'auditoria') return 'experienceAuditoria';
  if (p.startsWith('marca')) return 'marcas';
  return 'signatureQr';
}

/** Porcentaje (0-100) que factura DKitchen: 100 menos lo que conserva el licenciado. */
export const porcentajeTarifa = (plan: 'vitalicia' | 'pro', c: Categoria): number => 100 - LICENCIA.reparto[plan][c];

export interface LineaLiquidacion { factura: string; numero: string | null; cliente: string; producto: string; categoria: Categoria; baseCentimos: number; pagadaEn: number }
export interface Calculo {
  periodo: string; // AAAA-MM-01
  lineas: LineaLiquidacion[];
  porCategoria: Record<Categoria, { base: number; pct: number; tarifa: number }>;
  base: number;
  tarifa: number;
}

/** Inicio y fin (epoch s, hora de Madrid) del mes «AAAA-MM». */
function rangoMes(periodo: string): [number, number] {
  const [a, m] = periodo.split('-').map(Number);
  const desde = Date.parse(`${a}-${String(m).padStart(2, '0')}-01T00:00:00+01:00`) / 1000;
  const sig = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
  return [desde, Date.parse(`${sig}-01T00:00:00+01:00`) / 1000];
}

/** Mes anterior al de hoy (Madrid), «AAAA-MM». */
export function mesAnterior(ahora = new Date()): string {
  const [a, m] = ahora.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

/** Lo cobrado en el mes en la cuenta del licenciado, por categoría. Solo lectura en SU cuenta. */
export async function calcularMes(cuenta: string, plan: 'vitalicia' | 'pro', mes: string): Promise<Calculo> {
  const [desde, hasta] = rangoMes(mes);
  const lineas: LineaLiquidacion[] = [];
  await enCuenta(cuenta, async () => {
    let tras: string | undefined;
    // Facturas creadas desde 400 días antes (una cuota puede cobrarse tarde); se filtra por la fecha de pago.
    for (let pagina = 0; pagina < 50; pagina++) {
      const l = await stripe('GET', '/invoices', { status: 'paid', limit: 100, 'created[gte]': desde - 400 * 86400, 'created[lt]': hasta, ...(tras ? { starting_after: tras } : {}) });
      for (const f of l.data as ObjetoStripe[]) {
        const pagada = Number(f.status_transitions?.paid_at ?? 0);
        if (pagada < desde || pagada >= hasta || Number(f.amount_paid ?? 0) <= 0) continue;
        const meta = { ...(f.parent?.subscription_details?.metadata ?? {}), ...(f.metadata ?? {}) } as Record<string, string>;
        const categoria = categoriaDe(meta.producto);
        if (!categoria || meta.producto === 'prueba-cobro') continue;
        // Sin IVA: total sin impuestos y, si el pago fue parcial, en proporción a lo pagado.
        const sinIva = Number(f.total_excluding_tax ?? f.subtotal_excluding_tax ?? f.subtotal ?? 0);
        const total = Number(f.total ?? 0);
        const base = total > 0 ? Math.round(sinIva * Math.min(1, Number(f.amount_paid) / total)) : 0;
        if (base <= 0) continue;
        // Solo lo que creó la Plataforma (0136, control antifraude): una factura hecha a mano en su Stripe,
        // o de otro negocio que comparta esa cuenta, nunca entra en la liquidación.
        const ids = [String(f.id), f.parent?.subscription_details?.subscription].filter((x): x is string => typeof x === 'string');
        const nuestra = await comoAprovisionamiento(async (c) => (await c.query<{ v: boolean }>('SELECT dk.licencia_emitido_valido($1, $2) AS v', [cuenta, ids])).rows[0]?.v === true);
        if (nuestra) lineas.push({ factura: String(f.id), numero: f.number ?? null, cliente: String(f.customer_name ?? f.customer_email ?? f.customer ?? ''), producto: meta.producto, categoria, baseCentimos: base, pagadaEn: pagada });
      }
      if (!l.has_more || !l.data.length) break;
      tras = String(l.data[l.data.length - 1].id);
    }
  });
  const porCategoria = Object.fromEntries((Object.keys(NOMBRE_CATEGORIA) as Categoria[]).map((c) => {
    const base = lineas.filter((x) => x.categoria === c).reduce((s, x) => s + x.baseCentimos, 0);
    const pct = porcentajeTarifa(plan, c);
    return [c, { base, pct, tarifa: Math.round((base * pct) / 100) }];
  })) as Calculo['porCategoria'];
  const vals = Object.values(porCategoria);
  return { periodo: `${mes}-01`, lineas, porCategoria, base: vals.reduce((s, x) => s + x.base, 0), tarifa: vals.reduce((s, x) => s + x.tarifa, 0) };
}

type Licenciado = { id: string; plan: 'vitalicia' | 'pro'; estado: string; stripe_cuenta: string; stripe_cliente: string | null; email: string; nombre: string; codigo: string };

const eur = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

/**
 * Liquida un mes para todos los licenciados con cuenta. Idempotente: un mes ya facturado no se repite
 * (fila en public.licencia_liquidaciones + clave de idempotencia de Stripe por licenciado y mes).
 */
export async function liquidarMes(mes: string): Promise<{ licenciado: string; estado: string; tarifa: number }[]> {
  const lista = await comoAprovisionamiento(async (c) => (await c.query<Licenciado>('SELECT * FROM dk.licencias_para_liquidar()')).rows);
  const salida: { licenciado: string; estado: string; tarifa: number }[] = [];
  for (const l of lista) {
    const periodo = `${mes}-01`;
    try {
      const previa = await comoAprovisionamiento(async (c) => (await c.query<{ estado: string; factura: string | null }>('SELECT * FROM dk.liquidacion_de($1, $2)', [l.id, periodo])).rows[0]);
      if (previa && ['facturada', 'pagada', 'impagada'].includes(previa.estado)) { salida.push({ licenciado: l.codigo, estado: previa.estado, tarifa: -1 }); continue; }
      const calc = await calcularMes(l.stripe_cuenta, l.plan, mes);
      const detalle = { porCategoria: calc.porCategoria, lineas: calc.lineas };
      if (calc.tarifa <= 0) {
        await guardar(l.id, periodo, detalle, calc.base, 0, null, 'sin_tarifa', null);
        salida.push({ licenciado: l.codigo, estado: 'sin_tarifa', tarifa: 0 });
        continue;
      }
      if (!l.stripe_cliente) throw new Error('El licenciado no tiene cliente de Stripe en DKitchen.');
      const factura = await facturarTarifa(l, mes, calc);
      await guardar(l.id, periodo, detalle, calc.base, calc.tarifa, factura.id, factura.pagada ? 'pagada' : 'facturada', factura.error);
      salida.push({ licenciado: l.codigo, estado: factura.pagada ? 'pagada' : 'facturada', tarifa: calc.tarifa });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`Tarifa de uso: no se pudo liquidar ${l.codigo} (${mes})`, e);
      await guardar(l.id, periodo, {}, 0, 0, null, 'error', msg.slice(0, 500)).catch(() => {});
      salida.push({ licenciado: l.codigo, estado: 'error', tarifa: 0 });
    }
  }
  if (salida.length) {
    await enviarCorreoInterno(`Tarifa de uso ${mes}: ${salida.length} licenciado(s)`,
      `<p>Liquidación de la tarifa de uso de ${escaparHtml(mes)}:</p><ul>${salida.map((s) => `<li>${escaparHtml(s.licenciado)}: ${escaparHtml(s.estado)}${s.tarifa > 0 ? ` · ${eur(s.tarifa)} + IVA` : ''}</li>`).join('')}</ul>`).catch(() => {});
  }
  return salida;
}

const guardar = (id: string, periodo: string, detalle: unknown, base: number, tarifa: number, factura: string | null, estado: string, error: string | null) =>
  comoAprovisionamiento((c) => c.query('SELECT dk.liquidacion_guardar($1, $2, $3, $4, $5, $6, $7, $8)', [id, periodo, JSON.stringify(detalle), base, tarifa, factura, estado, error]));

/** Factura de DKitchen (cuenta propia) al licenciado: una línea por categoría + IVA, cargada en su tarjeta domiciliada. */
async function facturarTarifa(l: Licenciado, mes: string, calc: Calculo): Promise<{ id: string; pagada: boolean; error: string | null }> {

  const clave = `dk-tarifa-${l.id}-${mes}`;
  const f = await stripe('POST', '/invoices', {
    customer: l.stripe_cliente!, collection_method: 'charge_automatically', auto_advance: true,
    pending_invoice_items_behavior: 'exclude',
    description: `Agencia DKitchen · tarifa de uso de la Plataforma (${mes}) · cláusula 5 del contrato de licencia`,
    metadata: { producto: 'tarifa-uso', licencia: l.id, periodo: mes },
  }, clave);
  const iva = await tipoIva();
  for (const [c, v] of Object.entries(calc.porCategoria) as [Categoria, Calculo['porCategoria'][Categoria]][]) {
    if (v.tarifa <= 0) continue;
    await stripe('POST', '/invoiceitems', {
      customer: l.stripe_cliente!, invoice: f.id, currency: 'eur', amount: v.tarifa,
      description: `${NOMBRE_CATEGORIA[c]}: ${v.pct} % de ${eur(v.base)} cobrados (sin IVA)`.slice(0, 500),
      tax_rates: [iva], metadata: { producto: 'tarifa-uso', categoria: c },
    }, `${clave}-${c}`);
  }
  await stripe('POST', `/invoices/${f.id}/finalize`, { auto_advance: true }, `${clave}-fin`);
  try {
    const p = await stripe('POST', `/invoices/${f.id}/pay`, {}, `${clave}-pago`);
    return { id: String(f.id), pagada: p.status === 'paid', error: null };
  } catch (e) {
    // Sin tarjeta o rechazada: Stripe reintenta (auto_advance) y el licenciado la ve en su Central para pagarla.
    const msg = e instanceof Error ? e.message : String(e);
    await enviarCorreoCliente(l.email, 'Tu tarifa de uso de Agencia DKitchen está pendiente',
      `<p>Hola ${escaparHtml(l.nombre)}:</p><p>No hemos podido cargar la tarifa de uso de ${escaparHtml(mes)} (${eur(calc.tarifa)} + IVA) en tu tarjeta. Entra en tu Central, sección «Cobro», para revisar tu tarjeta y ver el detalle.</p>`,
      { titulo: 'Tarifa de uso pendiente', boton: { texto: 'Abrir mi Central', url: 'https://dkitchencorporate.es/socio/cobro' } }).catch(() => {});
    return { id: String(f.id), pagada: false, error: msg.slice(0, 300) };
  }
}
