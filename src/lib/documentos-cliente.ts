import 'server-only';
import { stripe, refPago, cuentaActual } from '@/lib/payments/stripe';
import { comoAprovisionamiento } from '@/lib/db';
import { contratosDeCobro, contratoDe, rellenar, type Contrato } from '@/lib/contratos';

/**
 * Documentos del cliente (01/11/2026, automatización de Alex): de cada cobro pagado salen su
 * factura (la de Stripe, con IVA y, si los dio, sus datos fiscales) y sus contratos rellenados
 * con los datos del cliente, del pago y de la aceptación (fecha, IP y versión). Nada se escribe
 * a mano: todo sale de Stripe y de la metadata que puso el servidor al crear el cobro.
 */
type O = Record<string, any>;

const euros = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const fecha = (iso: string | number) => new Date(typeof iso === 'number' ? iso * 1000 : iso).toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const ipCorta = (ip: string) => ip.replace(/(\d+\.\d+\.\d+)\.\d+$/, '$1.x').replace(/^([0-9a-f]+:[0-9a-f]+:[0-9a-f]+):.*$/i, '$1:…');

const BASE = () => process.env.NEXT_PUBLIC_SITE_URL || 'https://dkitchencorporate.es';
export const enlaceContrato = (factura: string) => `${BASE()}/documentos/contrato?r=${encodeURIComponent(refPago(factura))}`;

export type CobroDocumentado = {
  factura: string;
  numero: string;
  fecha: string;
  total: string;
  pdf: string | null;
  web: string | null;
  contratos: Contrato['id'][];
  valores: Record<string, string>;
  /** Aceptación del cliente (fecha, IP y versión). */
  firmado: string;
  /** Parte que emite el contrato (DKitchen o el licenciado): no lleva la IP del cliente. */
  emitido: string;
  /** Versión de cada contrato aceptada al pagar («licencia v3.2»); vacío en los cobros anteriores al 10/12. */
  versiones: string;
  nombreContacto: string;
  email: string;
  /** 0136: cobro de un cliente de un licenciado (cláusula 6.1): el licenciado figura como proveedor. */
  proveedor?: string;
};

/** Lee una factura pagada con todo lo necesario para sus contratos (null si no existe o no está pagada). */
export async function cobroDocumentado(factura: string): Promise<CobroDocumentado | null> {
  const f: O | null = await stripe('GET', `/invoices/${factura}`, { expand: ['customer'] }).catch(() => null);
  if (!f || f.status !== 'paid') return null;
  const idSub = f.parent?.subscription_details?.subscription;
  // La aceptación se guarda en el cobro tras crearlo: en una suscripción, se lee de la suscripción viva.
  const sub: O | null = idSub ? await stripe('GET', `/subscriptions/${idSub}`).catch(() => null) : null;
  const meta: Record<string, string> = { ...(f.parent?.subscription_details?.metadata ?? {}), ...(sub?.metadata ?? {}), ...(f.metadata ?? {}) };
  const cli: O = typeof f.customer === 'object' && f.customer ? f.customer : {};
  const nifFactura = ((f.custom_fields ?? []) as O[]).find((x) => x?.name === 'NIF')?.value as string | undefined;
  const nif = nifFactura
    // 10/12: con factura simplificada, los datos fiscales que el cliente haya completado después (Mi Agencia → Cobro).
    ?? (cli.metadata?.nif ? String(cli.metadata.nif) : undefined);
  const dir: O = (f.customer_address?.line1 ? f.customer_address : cli.address) ?? {};
  const domicilio = [dir.line1, [dir.postal_code, dir.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const contacto = String(meta.nombreContacto || cli.metadata?.contacto || '').trim();
  const comercial = String(meta.restauranteNombre || meta.negocio || cli.metadata?.negocio || '').trim();
  // Sin datos fiscales, la parte es la persona que contrata; su negocio va como nombre comercial (no al revés).
  const razon = !nifFactura && cli.metadata?.razon_social ? String(cli.metadata.razon_social)
    : !nif && contacto ? (comercial && comercial !== contacto ? `${contacto} (nombre comercial: ${comercial})` : contacto)
    : String(f.customer_name || cli.metadata?.razon_social || cli.name || meta.nombreContacto || f.customer_email || 'el Cliente');
  const local = String(meta.restauranteNombre || meta.negocio || cli.metadata?.negocio || razon);
  const concepto = ((f.lines?.data ?? []) as O[]).map((l) => String(l.description ?? '')).filter(Boolean).join(' · ') || String(f.description ?? '');
  const pagado = f.status_transitions?.paid_at ? fecha(Number(f.status_transitions.paid_at)) : fecha(Number(f.created));
  const acepto = meta.terminos_aceptados ? `aceptado el ${fecha(meta.terminos_aceptados)}${meta.terminos_ip ? ` desde la IP ${ipCorta(meta.terminos_ip)}` : ''} (${meta.contrato_version ? `contrato: ${meta.contrato_version}; términos: ${meta.terminos_version ?? '—'}` : `versión ${meta.terminos_version ?? '—'}`})` : 'aceptación al pagar';
  const enAgencia = contratosDeCobro(meta).includes('licencia');
  const nifTxt = nif ?? (enAgencia ? 'el que facilite en Mi Agencia' : 'no facilitado (factura simplificada)');
  const domTxt = domicilio || (enAgencia ? 'la dirección que facilite en Mi Agencia' : 'no facilitado');
  const valores: Record<string, string> = {
    'razón social o nombre del titular del local': razon,
    'razón social o nombre del titular': razon,
    'NIF': nifTxt,
    'dirección': domTxt,
    'nombre comercial': local,
    'desde la ficha del cliente': `${razon} · NIF ${nifTxt} · ${domTxt}`,
    'desde la ficha': local,
    'slug': meta.slug || 'tu-marca',
    'concepto del cobro': concepto,
    'importe pagado': `${euros(Number(f.amount_paid ?? 0))} (IVA incluido) · factura ${f.number ?? factura}`,
    'desde Stripe y el registro de aceptación': `Pagado el ${pagado}; ${acepto}`,
    'plan de la licencia': meta.producto === 'licencia-pro' ? 'Licencia mensual Pro' : 'Licencia vitalicia',
    'plaza de los 20 primeros Pro': meta.producto === 'licencia-pro' ? (meta.primeros_pro === '1' ? 'Sí' : 'No') : 'No aplica (licencia vitalicia)',
    'fin de la garantía': fecha(Number(f.status_transitions?.paid_at ?? f.created) + 15 * 86400),
    'desde el registro de aceptación al pagar': `${acepto}`,
    'Carta QR / Signature / Experience, desde la ficha': contratosDeCobro(meta).filter((c) => c !== 'encargado').map((c) => contratoDe(c).titulo.replace(/^Contrato (DKitchen )?/, '')).join(' · '),
  };
  // 0136 (Alex, 09/12): cliente de un licenciado → el proveedor que vende y factura es el licenciado;
  // DKitchen figura como titular de la Plataforma tecnológica (y sigue siendo el encargado del tratamiento).
  let proveedor: string | undefined;
  const cuenta = cuentaActual();
  if (cuenta) {
    // 0140: los datos fiscales que el licenciado guarda en Mi Agencia → Cobro; si no los hubiera, los de su cuenta de Stripe.
    const fiscal = await comoAprovisionamiento((q) => q.query<{ f: { nombre: string; nif: string; domicilio: string; email: string } | null }>(
      'SELECT dk.licencia_fiscal_por_cuenta($1) AS f', [cuenta])).then((r) => r.rows[0]?.f ?? null).catch(() => null);
    const a: O | null = fiscal ? null : await stripe('GET', '/account').catch(() => null);
    const nombre = fiscal ? `${fiscal.nombre}, con NIF ${fiscal.nif} y domicilio en ${fiscal.domicilio}`
      : String(a?.business_profile?.name || a?.settings?.dashboard?.display_name || a?.email || 'el licenciado');
    const correo = fiscal?.email ?? a?.email;
    proveedor = `${nombre}${correo ? `, con el correo ${correo}` : ''}, licenciado de Agencia DKitchen, que vende el servicio en su propio nombre, lo cobra y lo factura (en adelante, «el Proveedor»; en este contrato, las menciones a «DKitchen» referidas a la venta, el cobro, la facturación y la atención al Cliente se entienden hechas al Proveedor). La Plataforma tecnológica con la que se presta el servicio es de DKitchen (dkitchencorporate.es), que la mantiene y la actualiza`;
  }
  return {
    proveedor,
    factura, numero: String(f.number ?? factura), fecha: pagado, total: euros(Number(f.amount_paid ?? 0)),
    pdf: f.invoice_pdf ?? null, web: f.hosted_invoice_url ?? null,
    contratos: Number(f.amount_paid ?? 0) > 0 || meta.dk_prueba === '1' ? contratosDeCobro(meta) : [],
    valores, firmado: `Firmado electrónicamente: ${acepto}`,
    emitido: `Emitido electrónicamente y confirmado al recibir el pago, el ${pagado}`,
    versiones: String(meta.contrato_version ?? ''), nombreContacto: contacto,
    email: String(f.customer_email ?? cli.email ?? meta.email ?? ''),
  };
}

/** El contrato `id` de un cobro, ya rellenado. */
export function contratoRellenado(c: CobroDocumentado, id: Contrato['id']): Contrato {
  const hoja = rellenar(contratoDe(id), c.valores);
  // El encargo del tratamiento sigue siendo con DKitchen (titular de la Plataforma donde están los datos).
  return c.proveedor && id !== 'encargado' ? { ...hoja, partes: [c.proveedor, hoja.partes[1]], firmas: hoja.firmas.map((x) => x.replace(/^Por DKitchen$/, 'Por el Proveedor')) as [string, string] } : hoja;
}

/** ¿La versión aceptada al pagar es la misma que se muestra hoy? (si no consta, no se puede afirmar lo contrario) */
export function mismaVersion(c: CobroDocumentado, id: Contrato['id']): boolean {
  const v = c.versiones.split(', ').find((x) => x.startsWith(`${id} `));
  return !v || v === `${id} ${contratoDe(id).version}`;
}

/**
 * Copia fija de los contratos de un cobro, en PDF con su huella (10/12/2026): se envía al cliente y al buzón interno en
 * el momento del pago, así que un cambio posterior del texto no altera lo firmado. Nunca lanza: sin PDF, queda el enlace.
 */
export async function pdfsDeCobro(c: CobroDocumentado): Promise<{ filename: string; content: Buffer; contentType: string }[]> {
  try {
    const { pdfContrato, textoContrato, huellaDe } = await import('@/lib/contrato-comercial');
    return await Promise.all(c.contratos.map(async (id) => {
      const hoja = contratoRellenado(c, id);
      const pdf = await pdfContrato(hoja, {
        simulacion: false, firmadoEn: new Date(), huella: huellaDe(textoContrato(hoja)), email: c.email,
        firma: hoja.firmas.map((x) => `${x}: ${/^Por /.test(x) ? c.emitido : c.firmado}.`),
      });
      return { filename: `Contrato-DKitchen-${id}-${c.numero}.pdf`.replace(/[^A-Za-z0-9._-]/g, ''), content: Buffer.from(pdf), contentType: 'application/pdf' };
    }));
  } catch (e) { console.error(`Documentos: no se pudo generar el PDF de ${c.factura}`, e); return []; }
}

/** Facturas pagadas de un cliente de Stripe, la más reciente primero (para «Mis documentos»). */
export async function documentosDelCliente(cliente: string): Promise<{ factura: string; numero: string; fecha: string; total: string; pdf: string | null; contrato: string | null }[]> {
  const l: O = await stripe('GET', '/invoices', { customer: cliente, status: 'paid', limit: 50 });
  return ((l.data ?? []) as O[]).map((f) => ({
    factura: String(f.id), numero: String(f.number ?? f.id),
    fecha: fecha(Number(f.status_transitions?.paid_at ?? f.created)), total: euros(Number(f.amount_paid ?? 0)),
    pdf: f.invoice_pdf ?? null,
    // Los contratos se firman con el primer cobro de cada compra (no con las renovaciones).
    contrato: f.billing_reason === 'subscription_cycle' || f.metadata?.producto === 'tarifa-uso' ? null : enlaceContrato(String(f.id)),
  }));
}
