import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { FUNDADOR } from '@/lib/pricing-config';
import { enviarCorreoInterno } from '@/lib/email';
import { titular } from '@/lib/titular';

/**
 * Stripe (08/10/2026, único proveedor de pago; decisión de karc0 del 07/10).
 * API REST con fetch, sin SDK. Versión fijada:
 * 2026-09-30.endive (docs.stripe.com/changelog, comprobado el 08/10).
 *
 * Reglas:
 * - Todo cobro es una FACTURA de Stripe con el IVA (21 %) desglosado y
 *   añadido aparte: las suscripciones por su primera factura y los pagos
 *   únicos por una factura suelta. El precio sale siempre del servidor.
 * - El cliente paga en nuestra propia página /pago (Payment Element), nunca
 *   en una página de Stripe. /pago recibe una referencia firmada (refPago).
 * - Nada de `billing_cycle_anchor`: el día de cobro sale de `trial_end`
 *   (el ciclo se ancla al final de la prueba), que no cambia entre versiones.
 */

const BASE = 'https://api.stripe.com/v1';

// ─────────────────────────────────────────────────────────────
// Cuenta del licenciado (0136, 09/12/2026 · contrato de licencia v3, cláusulas 6.1 y 6.3)
// El cliente de un licenciado con su Stripe conectado se cobra EN LA CUENTA DEL LICENCIADO
// (cargo directo: factura con sus datos; DKitchen no toca el dinero). Todo lo que se ejecuta
// dentro de enCuenta(acct, …) va a esa cuenta (cabecera Stripe-Account) sin tocar cada función.
// Las referencias de pago llevan la cuenta: «acct_…~in_…» (firmadas, como siempre).
// ─────────────────────────────────────────────────────────────
const cuentaActiva = new AsyncLocalStorage<string>();
export const cuentaActual = (): string | null => cuentaActiva.getStore() ?? null;
export function enCuenta<T>(cuenta: string | null | undefined, fn: () => Promise<T>): Promise<T> {
  return cuenta && /^acct_[A-Za-z0-9]+$/.test(cuenta) ? cuentaActiva.run(cuenta, fn) : fn();
}
/** «acct_x~in_y» → ['acct_x', 'in_y']; un id normal → [null, id]. */
export function partirId(id: string): [string | null, string] {
  const m = /^(acct_[A-Za-z0-9]+)~(.+)$/.exec(id);
  return m ? [m[1], m[2]] : [null, id];
}
/**
 * Control al momento (0136, antifraude P0001): todo cobro que la Plataforma crea en la cuenta de un licenciado
 * queda anotado. El webhook solo da altas por cobros anotados: una factura hecha a mano en su Stripe no vale.
 * Si no se puede anotar, el cobro no se ofrece (lanza): mejor un reintento que un alta sin control.
 */
async function anotarEmitido(id: string): Promise<void> {
  const c = cuentaActual();
  if (!c) return;
  const { comoAprovisionamiento } = await import('@/lib/db');
  await comoAprovisionamiento((q) => q.query('SELECT dk.licencia_emitido_anotar($1, $2)', [c, id]));
}

/** Id con su cuenta delante si se está trabajando en la cuenta de un licenciado. */
export const idConCuenta = (id: string): string => { const c = cuentaActual(); return c && !id.includes('~') ? `${c}~${id}` : id; };

/**
 * Interruptor de cobros: con true (como del 25 al 30/10, sin pasarela) todo checkout
 * termina en una solicitud de alta (/pago/reserva) y Central recibe los
 * datos del cliente por correo para contactarle. No se cobra nada.
 */
export const pagosPausados = () => false;
const RESERVA = 'reserva';
const escapar = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
async function avisarReserva(cliente: string, concepto: string, metadata: Record<string, string | undefined>): Promise<string> {
  const filas = Object.entries({ cliente: cliente.replace(/^reserva:/, ''), concepto, ...metadata })
    .filter(([, v]) => v).map(([k, v]) => `<tr><td><b>${escapar(k)}</b></td><td>${escapar(String(v)).slice(0, 400)}</td></tr>`).join('');
  await enviarCorreoInterno(`Solicitud de alta: ${concepto}`, `<p>Un cliente quiere contratar. No hay pasarela de pago conectada: contactar con él para darle de alta.</p><table>${filas}</table>`).catch(() => {});
  return RESERVA;
}
export const VERSION_API_STRIPE = '2026-09-30.endive';
export const IVA_PORCENTAJE = 21;

function clave(): string {
  const v = process.env.STRIPE_SECRET_KEY;
  if (!v) throw new Error('Falta STRIPE_SECRET_KEY.');
  return v;
}

/** true si las claves de Stripe están puestas (las rutas responden 503 si no). */
export const stripeConfigurado = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PUBLISHABLE_KEY);

export const modoPruebaStripe = () => (process.env.STRIPE_SECRET_KEY ?? '').startsWith('sk_test_');

type Valor = string | number | boolean | null | undefined | Valor[] | { [k: string]: Valor };

/** Codifica objetos anidados al formato de Stripe: a[b][0][c]=v. */
function codificar(params: Record<string, Valor>): string {
  const partes: string[] = [];
  const recorrer = (v: Valor, k: string) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => recorrer(x, `${k}[${i}]`));
    else if (typeof v === 'object') for (const [h, x] of Object.entries(v)) recorrer(x, `${k}[${h}]`);
    else partes.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  };
  for (const [k, v] of Object.entries(params)) recorrer(v, k);
  return partes.join('&');
}

export class ErrorStripe extends Error {
  constructor(public estado: number, public codigo: string | undefined, mensaje: string) {
    super(mensaje);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ObjetoStripe = Record<string, any>;

export async function stripe(
  metodo: 'GET' | 'POST' | 'DELETE',
  ruta: string,
  params: Record<string, Valor> = {},
  idempotencia?: string,
  /** Cuenta conectada (Connect): la operación se hace en la cuenta del local (entradas de Experience). */
  cuenta?: string
): Promise<ObjetoStripe> {
  cuenta = cuenta ?? cuentaActiva.getStore();
  // Pausa: nada se escribe en la cuenta propia; las entradas de Experience (Connect, cuenta del local) siguen.
  if (pagosPausados() && metodo !== 'GET' && !cuenta) throw new Error('Cobros en pausa (PAGOS_PAUSADOS).');
  const cuerpo = codificar(params);
  const url = metodo === 'GET' && cuerpo ? `${BASE}${ruta}?${cuerpo}` : `${BASE}${ruta}`;
  const r = await fetch(url, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${clave()}`,
      'Stripe-Version': VERSION_API_STRIPE,
      ...(metodo === 'GET' ? {} : { 'Content-Type': 'application/x-www-form-urlencoded' }),
      ...(idempotencia ? { 'Idempotency-Key': idempotencia } : {}),
      ...(cuenta ? { 'Stripe-Account': cuenta } : {}),
    },
    body: metodo === 'GET' ? undefined : cuerpo,
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorStripe(r.status, j?.error?.code, `Stripe ${r.status}: ${j?.error?.message ?? 'sin detalle'}`);
  return j;
}

// ─────────────────────────────────────────────────────────────
// Catálogo: productos con id fijo y tipo de IVA único
// ─────────────────────────────────────────────────────────────

/** Productos ya comprobados en esta instancia: no se vuelven a pedir a Stripe (08/10, lentitud). */
const productosVistos = new Set<string>();

/** Producto con id propio (dk_…): idempotente, se crea la primera vez. */
export async function asegurarProducto(id: string, nombre: string): Promise<string> {
  const k = `${cuentaActual() ?? ''}:${id}`;
  if (productosVistos.has(k)) return id;
  try {
    await stripe('GET', `/products/${id}`);
  } catch (e) {
    if (!(e instanceof ErrorStripe) || e.estado !== 404) throw e;
    try {
      await stripe('POST', '/products', { id, name: nombre.slice(0, 250) });
    } catch (e2) {
      // Dos peticiones a la vez: la otra ya lo creó.
      if (!(e2 instanceof ErrorStripe) || e2.codigo !== 'resource_already_exists') throw e2;
    }
  }
  productosVistos.add(k);
  return id;
}

/** IVA y productos de un cobro, todo a la vez; luego crearSuscripcion los encuentra en caché. */
export async function prepararCatalogo(productos: { producto: string; nombre: string }[]): Promise<void> {
  if (pagosPausados()) return;
  await Promise.all([tipoIva(), ...productos.map((p) => asegurarProducto(p.producto, p.nombre))]);
}

// Por cuenta: la de DKitchen ('') y la de cada licenciado.
const ivaEnCache = new Map<string, string>();

/** Tipo de IVA del 21 % añadido aparte (exclusive), marcado con metadata dk=iva21. */
export async function tipoIva(): Promise<string> {
  const c = cuentaActual() ?? '';
  if (ivaEnCache.has(c)) return ivaEnCache.get(c)!;
  const lista = await stripe('GET', '/tax_rates', { active: true, inclusive: false, limit: 100 });
  const hallado = (lista.data as ObjetoStripe[]).find((t) => t.metadata?.dk === 'iva21' && Number(t.percentage) === IVA_PORCENTAJE);
  const id = hallado?.id ?? (await stripe('POST', '/tax_rates', {
    display_name: 'IVA', description: 'IVA España 21 %', jurisdiction: 'ES', country: 'ES',
    percentage: IVA_PORCENTAJE, inclusive: false, tax_type: 'vat', metadata: { dk: 'iva21' },
  }, c ? `dk-iva21-v1-${c}` : 'dk-iva21-v1')).id;
  ivaEnCache.set(c, id);
  return id;
}

const ivaIncluidoEnCache = new Map<string, string>();

/** Tipo de IVA del 21 % INCLUIDO en el precio (inclusive), marcado con metadata dk=iva21inc (licencia, 09/12). */
export async function tipoIvaIncluido(): Promise<string> {
  const c = cuentaActual() ?? '';
  if (ivaIncluidoEnCache.has(c)) return ivaIncluidoEnCache.get(c)!;
  const lista = await stripe('GET', '/tax_rates', { active: true, inclusive: true, limit: 100 });
  const hallado = (lista.data as ObjetoStripe[]).find((t) => t.metadata?.dk === 'iva21inc' && Number(t.percentage) === IVA_PORCENTAJE);
  const id = hallado?.id ?? (await stripe('POST', '/tax_rates', {
    display_name: 'IVA', description: 'IVA España 21 % incluido', jurisdiction: 'ES', country: 'ES',
    percentage: IVA_PORCENTAJE, inclusive: true, tax_type: 'vat', metadata: { dk: 'iva21inc' },
  }, c ? `dk-iva21inc-v1-${c}` : 'dk-iva21inc-v1')).id;
  ivaIncluidoEnCache.set(c, id);
  return id;
}

export const conIva = (centimos: number) => Math.round(centimos * (1 + IVA_PORCENTAJE / 100));

// ─────────────────────────────────────────────────────────────
// Clientes
// ─────────────────────────────────────────────────────────────

export interface DatosCliente {
  email: string;
  nombre: string;
  negocio?: string;
  telefono?: string;
  direccion?: { calle: string; localidad: string; cp: string };
}

/**
 * Quién emite la factura (10/12/2026): nombre, NIF y domicilio, obligatorios también en la simplificada (RD 1619/2012,
 * arts. 6 y 7). Stripe solo imprime el nombre comercial, así que va al pie de cada factura. En la cuenta de un
 * licenciado, los datos fiscales que él guardó en Mi Agencia. Sin datos, no se pone nada. Nunca lanza.
 */
export async function pieEmisor(): Promise<string | undefined> {
  try {
    const cuenta = cuentaActual();
    if (cuenta) {
      const { comoAprovisionamiento } = await import('@/lib/db');
      const f = (await comoAprovisionamiento((q) => q.query<{ f: { nombre: string; nif: string; domicilio: string } | null }>('SELECT dk.licencia_fiscal_por_cuenta($1) AS f', [cuenta]))).rows[0]?.f;
      return f ? `Factura emitida por ${f.nombre} · NIF ${f.nif} · ${f.domicilio}` : undefined;
    }
    const t = titular();
    return t ? `Factura emitida por ${t.nombre} · NIF ${t.nif}${t.domicilio ? ` · ${t.domicilio}` : ''} · Nombre comercial: DKitchen` : undefined;
  } catch (e) { console.error('Factura: no se pudieron leer los datos del emisor', e); return undefined; }
}

/** Reutiliza el cliente por correo; si no existe, lo crea (facturas en español). */
export async function asegurarCliente(d: DatosCliente): Promise<string> {
  const email = d.email.trim().toLowerCase();
  if (pagosPausados()) return `${RESERVA}:${email}`;
  const [lista, pie] = await Promise.all([stripe('GET', '/customers', { email, limit: 1 }), pieEmisor()]);
  // El pie del emisor va en el cliente: así lo llevan también las facturas de sus suscripciones y renovaciones.
  const emisor = pie ? { invoice_settings: { footer: pie } } : {};
  const existente = (lista.data as ObjetoStripe[])[0];
  const datos = {
    name: (d.negocio || d.nombre).slice(0, 200),
    phone: d.telefono || undefined,
    ...(d.direccion ? { address: { line1: d.direccion.calle.slice(0, 200), city: d.direccion.localidad.slice(0, 100), postal_code: d.direccion.cp, country: 'ES' } } : {}),
    preferred_locales: ['es'],
    metadata: { contacto: d.nombre.slice(0, 200), ...(d.negocio ? { negocio: d.negocio.slice(0, 200) } : {}) },
  };
  if (existente) {
    // 01/11: con datos fiscales guardados (factura completa), el nombre y la dirección son los fiscales.
    const fiscal = Boolean(existente.metadata?.nif);
    await stripe('POST', `/customers/${existente.id}`, { ...(fiscal ? { phone: datos.phone, preferred_locales: datos.preferred_locales } : datos), ...emisor });
    return existente.id as string;
  }
  return (await stripe('POST', '/customers', { email, ...datos, ...emisor })).id as string;
}

/**
 * Factura completa (01/11/2026, decisión de Alex: opcional, obligatoria por encima de 400 € IVA incl.).
 * El NIF va como campo personalizado de todas las facturas del cliente (invoice_settings), así lo
 * llevan también las renovaciones; la razón social y la dirección, como nombre y dirección del cliente.
 */
export async function guardarDatosFiscales(cliente: string, d: { razon: string; nif: string; calle: string; cp: string; localidad: string }): Promise<void> {
  await stripe('POST', `/customers/${cliente}`, {
    name: d.razon,
    address: { line1: d.calle, postal_code: d.cp, city: d.localidad, country: 'ES' },
    invoice_settings: { custom_fields: [{ name: 'NIF', value: d.nif }] },
    metadata: { nif: d.nif, razon_social: d.razon },
  });
}

/** Datos fiscales que lleva una factura ya finalizada (null = factura sin NIF del cliente). */
function fiscalDe(f: ObjetoStripe | undefined): { razon: string; nif: string } | null {
  const c = ((f?.custom_fields ?? []) as ObjetoStripe[]).find((x) => x?.name === 'NIF');
  return c?.value ? { razon: String(f?.customer_name ?? ''), nif: String(c.value) } : null;
}

// ─────────────────────────────────────────────────────────────
// Referencia firmada para /pago (nadie puede pedir el secreto de un pago ajeno)
// ─────────────────────────────────────────────────────────────

function firma(id: string): string {
  return createHmac('sha256', `dk-pago:${clave()}`).update(id).digest('base64url').slice(0, 22);
}

export const refPago = (id: string) => { const t = idConCuenta(id); return `${t}.${firma(t)}`; };

export function leerRefPago(ref: string | null | undefined): string | null {
  const [id, f] = String(ref ?? '').split('.');
  if (!id || !f || !/^(acct_[A-Za-z0-9]+~)?(in|sub)_[A-Za-z0-9]+$/.test(id)) return null;
  const a = Buffer.from(firma(id));
  const b = Buffer.from(f);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/**
 * En una preview de Vercel el pago se abre en la propia preview (allí están
 * las claves de prueba), aunque quien llama pase el dominio de producción.
 */
function origenPago(origen: string): string {
  const rama = process.env.VERCEL_ENV === 'preview' ? process.env.VERCEL_BRANCH_URL : undefined;
  return rama ? `https://${rama}` : origen;
}

export const urlPago = (origen: string, id: string) =>
  id === RESERVA ? `${origenPago(origen)}/pago/reserva` : `${origenPago(origen)}/pago?r=${encodeURIComponent(refPago(id))}`;

// ─────────────────────────────────────────────────────────────
// Cobros
// ─────────────────────────────────────────────────────────────

export interface Linea {
  /** Id fijo del producto en Stripe (dk_…). */
  producto: string;
  nombre: string;
  centimos: number;
  /** Importe con el IVA ya incluido (licencia, 09/12): se cobra con el tipo de IVA incluido. */
  ivaIncluido?: boolean;
}

/**
 * Metadata común de todo cobro. `producto` es lo que entiende el webhook y
 * `destino` es la página a la que vuelve el cliente tras pagar (paso 3).
 * Stripe limita cada valor a 500 caracteres.
 */
export type Metadata = Record<string, string | undefined>;

const limpiar = (m: Metadata) =>
  Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v).slice(0, 500)]));

/**
 * Receta del cobro (07/10/2026): lo necesario para rehacerlo idéntico con un
 * código promocional (las facturas ya finalizadas no admiten descuentos). Si no
 * cabe en los 500 caracteres de Stripe, ese cobro no admite códigos.
 */
const RECETA = 'dk_receta';
const receta = (o: unknown) => { const t = JSON.stringify(o); return t.length <= 500 ? t : undefined; };
const descuentos = (promocion?: string) => (promocion ? [{ promotion_code: promocion }] : undefined);

/** Pago único: factura suelta con sus líneas e IVA, finalizada y lista para pagar en /pago. */
export async function crearFacturaUnica(cliente: string, lineas: Linea[], metadata: Metadata, descripcion: string, promocion?: string, cuponTotal?: string): Promise<string> {
  if (pagosPausados()) return avisarReserva(cliente, descripcion, metadata);
  const pie = await pieEmisor();
  const [, factura] = await Promise.all([
    prepararCatalogo(lineas),
    stripe('POST', '/invoices', {
      customer: cliente,
      collection_method: 'charge_automatically',
      auto_advance: false,
      pending_invoice_items_behavior: 'exclude',
      description: descripcion.slice(0, 500),
      footer: pie,
      discounts: cuponTotal ? [{ coupon: cuponTotal }] : descuentos(promocion),
      metadata: limpiar({ ...metadata, [RECETA]: cuponTotal ? undefined : receta({ l: lineas }) }),
    }),
  ]);
  const iva = await tipoIva();
  const ivaIncluido = lineas.some((l) => l.ivaIncluido) ? await tipoIvaIncluido() : iva;
  // Las líneas, una tras otra: así salen en la factura en el mismo orden.
  for (const l of lineas) {
    await stripe('POST', '/invoiceitems', {
      customer: cliente,
      invoice: factura.id,
      currency: 'eur',
      amount: Math.round(l.centimos),
      description: l.nombre.slice(0, 500),
      tax_rates: [l.ivaIncluido ? ivaIncluido : iva],
      metadata: { producto: l.producto },
    });
  }
  await stripe('POST', `/invoices/${factura.id}/finalize`, { auto_advance: false });
  await anotarEmitido(String(factura.id));
  return factura.id as string;
}

/**
 * Busca una factura abierta (status: 'open') del mismo cliente y producto/embudo
 * creada en las últimas 24 horas cuyo importe coincida con el catálogo actual.
 * Si el precio cambió o tiene más de 24 h, se anula (void) para no dejar facturas
 * obsoletas abiertas. Si coincide y sigue vigente, se reutiliza su id (y se actualiza
 * metadata si se proporciona).
 */
export async function buscarFacturaAbierta(
  cliente: string,
  filtroMeta: { clave: string; valor: string },
  centimosBaseEsperados: number,
  metaNueva?: Metadata
): Promise<string | null> {
  if (pagosPausados() || !cliente || cliente.startsWith(RESERVA)) return null;
  try {
    const lista = await stripe('GET', '/invoices', { customer: cliente, status: 'open', limit: 10 });
    const facturas = (lista.data as ObjetoStripe[]) || [];
    const ahora = Math.floor(Date.now() / 1000);
    const unDia = 24 * 60 * 60;

    for (const f of facturas) {
      if (f.status !== 'open') continue;
      if (f.metadata?.[filtroMeta.clave] !== filtroMeta.valor) continue;

      const creada = Number(f.created ?? 0);
      if (ahora - creada > unDia) {
        await stripe('POST', `/invoices/${f.id}/void`).catch(() => {});
        continue;
      }

      const subtotal = Number(f.subtotal ?? 0);
      const totalEsperado = conIva(centimosBaseEsperados);
      const coincideImporte = subtotal === Math.round(centimosBaseEsperados) || Number(f.amount_due ?? 0) === totalEsperado;

      if (!coincideImporte) {
        await stripe('POST', `/invoices/${f.id}/void`).catch(() => {});
        continue;
      }

      if (metaNueva && Object.keys(metaNueva).length > 0) {
        await stripe('POST', `/invoices/${f.id}`, { metadata: limpiar({ ...(f.metadata ?? {}), ...metaNueva }) }).catch(() => {});
      }

      return f.id as string;
    }
  } catch (e) {
    console.error('Error buscando factura abierta en Stripe:', e);
  }
  return null;
}

export interface DatosSuscripcion {
  cliente: string;
  /** Cuota recurrente mensual (sin IVA). */
  cuota: Linea;
  /** Cargos de hoy además de la cuota (el 1 € del QR, la entrada de Signature…). */
  hoy?: Linea[];
  /** Cada cuántos meses se cobra la cuota (Fundador: 3). Por defecto, 1. */
  intervaloMeses?: number;
  /** Fin de la prueba (segundos Unix): hasta entonces no se cobra la cuota. */
  finPrueba?: number;
  metadata: Metadata;
  /** Código promocional ya validado (promo_…). */
  promocion?: string;
  /** Cupón fijo del producto (Signature Fundador). Con cupón, el cobro no admite códigos promocionales. */
  cupon?: string;
  /** Cupón sobre TODO el cobro (cliente de prueba de dirección, 01/11): sin códigos ni tarjeta. */
  cuponTotal?: string;
}

/** Cupón del 100 % para los clientes de PRUEBA que crea dirección (01/11, autorizado por karc0). Nunca es un código público. */
export const CUPON_PRUEBAS = 'dk_pruebas_100';
export async function asegurarCuponPruebas(): Promise<string> {
  if (pagosPausados()) return CUPON_PRUEBAS;
  try {
    await stripe('GET', `/coupons/${CUPON_PRUEBAS}`);
  } catch (e) {
    if (!(e instanceof ErrorStripe) || e.estado !== 404) throw e;
    try {
      await stripe('POST', '/coupons', { id: CUPON_PRUEBAS, name: 'Pruebas internas 100 %', percent_off: 100, duration: 'forever', metadata: { uso: 'pruebas de punta a punta de Claude' } });
    } catch (e2) {
      if (!(e2 instanceof ErrorStripe) || e2.codigo !== 'resource_already_exists') throw e2;
    }
  }
  return CUPON_PRUEBAS;
}

/**
 * Cupón de importe fijo, creado una sola vez en Stripe con un id estable.
 * `meses`: cuántos meses se aplica desde que empieza la suscripción (incluida la prueba).
 */
export async function asegurarCupon(id: string, d: { nombre: string; centimos: number; meses: number }): Promise<string> {
  if (pagosPausados()) return id;
  try {
    await stripe('GET', `/coupons/${id}`);
  } catch (e) {
    if (!(e instanceof ErrorStripe) || e.estado !== 404) throw e;
    try {
      await stripe('POST', '/coupons', { id, name: d.nombre.slice(0, 40), amount_off: d.centimos, currency: 'eur', duration: 'repeating', duration_in_months: d.meses });
    } catch (e2) {
      if (!(e2 instanceof ErrorStripe) || e2.codigo !== 'resource_already_exists') throw e2;
    }
  }
  return id;
}

/** Cupón porcentual con id estable, creado una sola vez (licencia Pro: 50 % durante 2 meses, 09/12). */
export async function asegurarCuponPorcentaje(id: string, d: { nombre: string; porcentaje: number; meses: number }): Promise<string> {
  if (pagosPausados()) return id;
  try {
    await stripe('GET', `/coupons/${id}`);
  } catch (e) {
    if (!(e instanceof ErrorStripe) || e.estado !== 404) throw e;
    try {
      await stripe('POST', '/coupons', { id, name: d.nombre.slice(0, 40), percent_off: d.porcentaje, duration: 'repeating', duration_in_months: d.meses });
    } catch (e2) {
      if (!(e2 instanceof ErrorStripe) || e2.codigo !== 'resource_already_exists') throw e2;
    }
  }
  return id;
}

/** Suscripciones activas con esta metadata (búsqueda de Stripe; puede tardar ~1 min en reflejar las nuevas). */
export async function contarSuscripcionesActivas(clave: string, valor: string, extra?: { clave: string; valor: string }): Promise<number> {
  const q = [`status:'active'`, `metadata['${clave}']:'${valor}'`, ...(extra ? [`metadata['${extra.clave}']:'${extra.valor}'`] : [])].join(' AND ');
  const r = await stripe('GET', '/subscriptions/search', { query: q, limit: 100 });
  return ((r.data ?? []) as ObjetoStripe[]).length;
}

/**
 * Suscripción incompleta hasta que el cliente paga en /pago. Con prueba,
 * Stripe ancla el ciclo al final de la prueba: si la prueba acaba un día 12,
 * se cobra cada día 12.
 */
export async function crearSuscripcion(d: DatosSuscripcion): Promise<string> {
  if (pagosPausados()) return avisarReserva(d.cliente, d.cuota.nombre, d.metadata);
  await prepararCatalogo([d.cuota, ...(d.hoy ?? [])]);
  const iva = await tipoIva();
  const ivaCuota = d.cuota.ivaIncluido ? await tipoIvaIncluido() : iva;
  const sub = await stripe('POST', '/subscriptions', {
    customer: d.cliente,
    // El cupón va en la línea de la cuota: así nunca descuenta los cargos de hoy (la entrada).
    items: [{ price_data: { currency: 'eur', product: d.cuota.producto, unit_amount: Math.round(d.cuota.centimos), recurring: { interval: 'month', interval_count: d.intervaloMeses ?? 1 } }, discounts: d.cupon ? [{ coupon: d.cupon }] : undefined }],
    add_invoice_items: (d.hoy ?? []).map((l) => ({
      price_data: { currency: 'eur', product: l.producto, unit_amount: Math.round(l.centimos) },
      tax_rates: [iva],
    })),
    default_tax_rates: [ivaCuota],
    trial_end: d.finPrueba,
    trial_settings: d.finPrueba ? { end_behavior: { missing_payment_method: 'cancel' } } : undefined,
    payment_behavior: 'default_incomplete',
    payment_settings: { save_default_payment_method: 'on_subscription' },
    discounts: d.cuponTotal ? [{ coupon: d.cuponTotal }] : d.cupon ? undefined : descuentos(d.promocion),
    // 01/11: el cupón fijo (k) entra en la receta para rehacer el cobro con los datos fiscales; con k no se admiten códigos.
    metadata: limpiar({ ...d.metadata, [RECETA]: d.cuponTotal ? undefined : receta({ c: d.cuota, h: d.hoy ?? [], t: d.finPrueba ?? null, m: d.intervaloMeses ?? 1, ...(d.cupon ? { k: d.cupon } : {}) }) }),
    expand: ['latest_invoice'],
  });
  await anotarEmitido(String(sub.id));
  // Hoy no se cobra nada (upgrade en prueba, enlace sin primer cobro): la
  // tarjeta se guarda con un SetupIntent propio, enlazado a la suscripción por
  // metadata; el webhook (setup_intent.succeeded) la deja como tarjeta de cobro.
  // Cliente de prueba (cupón del 100 %): sin tarjeta; el webhook lo activa con la factura de 0 €.
  if (Number(sub.latest_invoice?.amount_due ?? 0) === 0 && !d.cuponTotal) {
    const si = await stripe('POST', '/setup_intents', {
      customer: d.cliente, usage: 'off_session', automatic_payment_methods: { enabled: true },
      metadata: { suscripcion: sub.id },
    });
    await stripe('POST', `/subscriptions/${sub.id}`, { metadata: { setup_intent: si.id } });
  }
  return sub.id as string;
}

/** Primer día 12 (09:00 UTC ≈ 10–11 h en Madrid) a partir de `desde`. */
export function proximoDia12(desde: Date): number {
  let t = Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), 12, 9);
  if (t < desde.getTime()) t = Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth() + 1, 12, 9);
  return Math.floor(t / 1000);
}

/** QR (decisión de karc0 del 08/10): gratis hasta el primer día 12 que caiga pasados 30 días. */
export const finPruebaQr = (ahora = new Date()) => proximoDia12(new Date(ahora.getTime() + 30 * 86400000));

// ─────────────────────────────────────────────────────────────
// Lo que necesita la página /pago
// ─────────────────────────────────────────────────────────────

export interface ResumenPago {
  id: string;
  tipo: 'pago' | 'tarjeta';
  /** Secreto del PaymentIntent (pago) o del SetupIntent (tarjeta, cobro de 0 € hoy). */
  secreto: string | null;
  estado: 'pendiente' | 'pagado' | 'caducado';
  lineas: { nombre: string; centimos: number }[];
  baseCentimos: number;
  ivaCentimos: number;
  totalCentimos: number;
  recurrente: { cuotaCentimos: number; desde: number | null; nombre: string; meses?: number; ivaIncluido?: boolean; mesesDescuento?: number } | null;
  metadata: Record<string, string>;
  email: string | null;
  /** Cliente de Stripe (cus_…). */
  cliente: string | null;
  /** Cuenta del licenciado donde se cobra (acct_…); null = cuenta de DKitchen. */
  cuenta: string | null;
  /** Código promocional aplicado (importe descontado hoy, sin IVA). */
  descuento: { codigo: string; centimos: number; texto: string } | null;
  /** Si el cobro admite códigos. En la cuenta de un licenciado, nunca: tarifas oficiales (licencia, 6.4). */
  admiteCodigo: boolean;
  /** Si el cobro se puede rehacer idéntico (para ponerle los datos fiscales). */
  rehacible: boolean;
  /** Razón social y NIF que lleva la factura de hoy (null = sin datos fiscales). */
  fiscal: { razon: string; nif: string } | null;
}

/** Receta del cobro (null si no tiene). */
function recetaDe(m: Record<string, string> | undefined): { l?: Linea[]; c?: Linea; h?: Linea[]; t?: number | null; m?: number; k?: string } | null {
  try { return m?.[RECETA] ? JSON.parse(m[RECETA]) : null; } catch { return null; }
}

function lineasDe(factura: ObjetoStripe) {
  return ((factura.lines?.data ?? []) as ObjetoStripe[])
    .filter((l) => Number(l.amount) !== 0)
    .map((l) => ({ nombre: String(l.description ?? ''), centimos: Number(l.amount) }));
}

function totalesDe(factura: ObjetoStripe) {
  const iva = ((factura.total_taxes ?? []) as ObjetoStripe[]).reduce((s, t) => s + Number(t.amount ?? 0), 0);
  return { baseCentimos: Number(factura.total_excluding_tax ?? factura.subtotal ?? 0), ivaCentimos: iva, totalCentimos: Number(factura.total ?? 0) };
}

const eurosTexto = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

/** Cupones ya leídos en esta instancia (no cambian de importe ni duración). */
const cupones = new Map<string, ObjetoStripe>();
async function cupon(id: string): Promise<ObjetoStripe> {
  const visto = cupones.get(id);
  if (visto) return visto;
  const c = await stripe('GET', `/coupons/${encodeURIComponent(id)}`).catch(() => null);
  if (c) cupones.set(id, c);
  return c ?? {};
}

async function descuentoDe(lista: unknown, factura: ObjetoStripe | undefined): Promise<ResumenPago['descuento']> {
  const d = ((Array.isArray(lista) ? lista : []) as ObjetoStripe[]).find((x) => x && typeof x === 'object' && x.promotion_code);
  if (!d) return null;
  const pc = (typeof d.promotion_code === 'object' ? d.promotion_code : {}) as ObjetoStripe;
  // Un cupón de una sola vez ya no figura en la suscripción, solo en su primera factura (sin expandir el cupón).
  const idCupon = pc.promotion?.coupon ?? d.source?.coupon;
  const c = (typeof idCupon === 'string' ? await cupon(idCupon) : idCupon ?? {}) as ObjetoStripe;
  const cuanto = c.percent_off ? `${c.percent_off} %` : c.amount_off ? eurosTexto(Number(c.amount_off)) : '';
  const cuando = c.duration === 'forever' ? 'en todos los cobros' : c.duration === 'repeating' ? `durante ${c.duration_in_months} meses` : 'en este pago';
  const centimos = ((factura?.total_discount_amounts ?? []) as ObjetoStripe[]).reduce((t, x) => t + Number(x.amount ?? 0), 0);
  return { codigo: String(pc.code ?? ''), centimos, texto: cuanto ? `−${cuanto} ${cuando}` : '' };
}

export async function resumenPago(idRef: string): Promise<ResumenPago | null> {
  const [cuentaRef, id] = partirId(idRef);
  if (cuentaRef) return enCuenta(cuentaRef, () => resumenPago(id));
  const cuenta = cuentaActual();
  try {
    if (id.startsWith('in_')) {
      const f = await stripe('GET', `/invoices/${id}`, { expand: ['confirmation_secret', 'customer', 'discounts.promotion_code.promotion.coupon'] });
      return {
        id, tipo: 'pago', secreto: f.confirmation_secret?.client_secret ?? null,
        estado: f.status === 'paid' ? 'pagado' : f.status === 'open' ? 'pendiente' : 'caducado',
        lineas: lineasDe(f), ...totalesDe(f), recurrente: null, metadata: f.metadata ?? {},
        email: f.customer_email ?? f.customer?.email ?? null, cliente: f.customer?.id ?? (typeof f.customer === 'string' ? f.customer : null), cuenta,
        descuento: await descuentoDe(f.discounts, f), admiteCodigo: Boolean(!cuenta && recetaDe(f.metadata) && !recetaDe(f.metadata)?.k),
        rehacible: Boolean(recetaDe(f.metadata)), fiscal: fiscalDe(f),
      };
    }
    const s = await stripe('GET', `/subscriptions/${id}`, { expand: ['latest_invoice.confirmation_secret', 'latest_invoice.discounts.promotion_code', 'customer', 'discounts.promotion_code.promotion.coupon'] });
    const f = s.latest_invoice as ObjetoStripe;
    const cobraHoy = Number(f?.amount_due ?? 0) > 0;
    const item = (s.items?.data?.[0] ?? {}) as ObjetoStripe;
    // Tarjeta y descuento a la vez (08/10, lentitud).
    const [si, descuento] = await Promise.all([
      !cobraHoy && s.metadata?.setup_intent ? stripe('GET', `/setup_intents/${s.metadata.setup_intent}`) : null,
      descuentoDe(s.discounts?.length ? s.discounts : f?.discounts, f),
    ]);
    const pagado = cobraHoy ? f?.status === 'paid' && s.status !== 'incomplete'
      : s.metadata?.dk_prueba === '1' ? ['active', 'trialing'].includes(String(s.status)) : si?.status === 'succeeded';
    return {
      id, tipo: cobraHoy ? 'pago' : 'tarjeta',
      secreto: cobraHoy ? f?.confirmation_secret?.client_secret ?? null : si?.client_secret ?? null,
      estado: s.status === 'incomplete_expired' || s.status === 'canceled' ? 'caducado' : pagado ? 'pagado' : 'pendiente',
      lineas: f ? lineasDe(f) : [], ...(f ? totalesDe(f) : { baseCentimos: 0, ivaCentimos: 0, totalCentimos: 0 }),
      recurrente: {
        // Signature Fundador (0070): el cupón de la cuota la deja en el precio de fundador el primer año.
        cuotaCentimos: s.metadata?.fundador === 'signature' ? FUNDADOR.signature.mensual * 100 : Number(item.price?.unit_amount ?? 0),
        meses: Number(item.price?.recurring?.interval_count ?? 1),
        desde: s.status === 'trialing' || s.status === 'incomplete' ? (s.trial_end ?? null) : (s.items?.data?.[0]?.current_period_end ?? null),
        nombre: String(s.metadata?.concepto ?? ''),
        ivaIncluido: s.metadata?.iva_incluido === '1',
        mesesDescuento: s.metadata?.primeros_pro === '1' ? 2 : undefined,
      },
      metadata: s.metadata ?? {},
      email: s.customer?.email ?? null, cliente: s.customer?.id ?? (typeof s.customer === 'string' ? s.customer : null), cuenta,
      descuento, admiteCodigo: Boolean(!cuenta && recetaDe(s.metadata) && !recetaDe(s.metadata)?.k),
      rehacible: Boolean(recetaDe(s.metadata)), fiscal: fiscalDe(f),
    };
  } catch (e) {
    console.error(`Stripe: no se pudo leer el pago ${id}:`, e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// Códigos promocionales (07/10/2026): se crean en el Dashboard de Stripe
// (Productos → Cupones → código). Se validan aquí y Stripe aplica las
// restricciones del código (caducidad, usos, importe mínimo, productos).
// ─────────────────────────────────────────────────────────────

async function buscarCodigo(codigo: string): Promise<ObjetoStripe | null> {
  const limpio = codigo.trim().slice(0, 60);
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(limpio)) return null;
  // Tal cual y en mayúsculas a la vez (08/10, lentitud); gana la forma escrita.
  const listas = await Promise.all([...new Set([limpio, limpio.toUpperCase()])].map((c) => stripe('GET', '/promotion_codes', { code: c, active: true, limit: 1 })));
  return listas.map((l) => (l.data as ObjetoStripe[])[0]).find(Boolean) ?? null;
}

/** Claves de la metadata que no se copian al rehacer un cobro. */
const INTERNAS = new Set([RECETA, 'setup_intent', 'terminos_version', 'terminos_aceptados', 'terminos_ip', 'contrato_version', 'sustituida_por']);
const metaCopiable = (m: Record<string, string> | undefined) => Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => !INTERNAS.has(k)));

/**
 * Aplica (o quita, con código vacío) un código promocional a un cobro aún sin
 * pagar: rehace el cobro idéntico con el descuento. Devuelve el id del cobro
 * nuevo y `retirar`, que anula el anterior: quien llama lo ejecuta después de
 * responder (after), para que el cliente no espere a esa limpieza (08/10).
 * Nunca lanza: los errores vuelven como texto para el cliente.
 */
export async function aplicarCodigo(idRef: string, codigo: string): Promise<{ ok: true; id: string; retirar: () => Promise<void> } | { ok: false; error: string }> {
  const [cuentaRef, id] = partirId(idRef);
  if (cuentaRef) return enCuenta(cuentaRef, () => aplicarCodigo(id, codigo));
  try {
    const [actual, promo] = await Promise.all([resumenPago(id), codigo.trim() ? buscarCodigo(codigo) : null]);
    if (!actual || actual.estado !== 'pendiente') return { ok: false, error: 'Este pago ya no se puede modificar.' };
    if (!actual.admiteCodigo) return { ok: false, error: 'Este pago no admite códigos. Vuelve a empezar desde la página del producto.' };
    if (codigo.trim() && !promo) return { ok: false, error: 'Ese código no existe o ya no está activo.' };
    return { ok: true, ...(await rehacer(id, actual, promo?.id)) };
  } catch (e) {
    console.error(`No se pudo aplicar el código a ${id}:`, e);
    if (e instanceof ErrorStripe && e.estado < 500) return { ok: false, error: 'Ese código no se puede usar en este pedido.' };
    return { ok: false, error: 'No se pudo aplicar el código. Inténtalo de nuevo en unos segundos.' };
  }
}

/**
 * Datos fiscales en un cobro sin pagar (01/11): la factura ya finalizada no admite cambiar el
 * cliente, así que se guardan en el cliente de Stripe y el cobro se rehace idéntico (mismas líneas,
 * cupón fijo y código promocional). Nunca lanza.
 */
export async function rehacerConDatosFiscales(idRef: string, d: { razon: string; nif: string; calle: string; cp: string; localidad: string }): Promise<{ ok: true; id: string; retirar: () => Promise<void> } | { ok: false; error: string }> {
  const [cuentaRef, id] = partirId(idRef);
  if (cuentaRef) return enCuenta(cuentaRef, () => rehacerConDatosFiscales(id, d));
  try {
    const actual = await resumenPago(id);
    if (!actual || actual.estado !== 'pendiente' || !actual.cliente) return { ok: false, error: 'Este pago ya no se puede modificar.' };
    await guardarDatosFiscales(actual.cliente, d);
    if (!actual.rehacible) return { ok: false, error: 'Hemos guardado tus datos fiscales para tus próximas facturas, pero este pago no se puede rehacer. Escríbenos y te enviamos la factura completa.' };
    const promo = actual.descuento?.codigo ? (await buscarCodigo(actual.descuento.codigo))?.id : undefined;
    return { ok: true, ...(await rehacer(id, actual, promo)) };
  } catch (e) {
    console.error(`No se pudieron poner los datos fiscales en ${id}:`, e);
    return { ok: false, error: 'No se pudieron guardar los datos. Inténtalo de nuevo en unos segundos.' };
  }
}

/** Rehace un cobro sin pagar idéntico (líneas, prueba, intervalo y cupón fijo) con el código indicado. */
async function rehacer(id: string, actual: ResumenPago, promocion?: string): Promise<{ id: string; retirar: () => Promise<void> }> {
    // La limpieza corre después de responder (after): se lleva la cuenta consigo.
    const c = cuentaActual();
    const rec = recetaDe(actual.metadata) ?? {};
    if (id.startsWith('in_')) {
      const f = await stripe('GET', `/invoices/${id}`);
      const nuevo = await crearFacturaUnica(String(f.customer), rec.l ?? [], metaCopiable(f.metadata), String(f.description ?? ''), promocion);
      return { id: idConCuenta(nuevo), retirar: () => enCuenta(c, async () => {
        await stripe('POST', `/invoices/${id}/void`).catch((e) => console.error(`No se pudo anular la factura ${id}:`, e));
      }) };
    }
    if (!actual.cliente || !rec.c) throw new Error(`La suscripción ${id} no tiene cliente o receta.`);
    const nuevo = await crearSuscripcion({ cliente: actual.cliente, cuota: rec.c, hoy: rec.h, finPrueba: rec.t ?? undefined, intervaloMeses: rec.m ?? 1, metadata: metaCopiable(actual.metadata), promocion, cupon: rec.k });
    return { id: idConCuenta(nuevo), retirar: () => enCuenta(c, async () => {
      // Marca para que el webhook no avise de una «suscripción terminada» que solo se ha sustituido.
      await stripe('POST', `/subscriptions/${id}`, { metadata: { sustituida_por: nuevo } }).catch(() => {});
      await stripe('DELETE', `/subscriptions/${id}`).catch((e) => console.error(`No se pudo cancelar la suscripción ${id}:`, e));
    }) };
}

/** Registra la aceptación de los términos (A4) en el objeto que se paga: fecha, IP y versión. */
export async function registrarTerminos(idRef: string, ip: string, version: string, contratos = ''): Promise<void> {
  const [cuentaRef, id] = partirId(idRef);
  if (cuentaRef) return enCuenta(cuentaRef, () => registrarTerminos(id, ip, version, contratos));
  const ruta = id.startsWith('in_') ? `/invoices/${id}` : `/subscriptions/${id}`;
  await stripe('POST', ruta, { metadata: { terminos_version: version, terminos_aceptados: new Date().toISOString(), terminos_ip: ip.slice(0, 60), ...(contratos ? { contrato_version: contratos.slice(0, 300) } : {}) } });
}

// ─────────────────────────────────────────────────────────────
// Gestión posterior
// ─────────────────────────────────────────────────────────────

/** Baja desde el Admin (H2): cancela al final del periodo pagado. Nunca lanza. */
export async function cancelarAlFinalDelPeriodo(suscripcion: string): Promise<{ ok: true; finPeriodo: number | null } | { ok: false; error: string }> {
  try {
    const s = await stripe('POST', `/subscriptions/${encodeURIComponent(suscripcion)}`, { cancel_at_period_end: true });
    return { ok: true, finPeriodo: s.cancel_at ?? s.items?.data?.[0]?.current_period_end ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Suscripciones vivas (activa, en prueba o con impago) de un cliente, la más reciente primero. */
/** Cliente de PRUEBA archivado: cancela YA todas sus suscripciones (solo si llevan dk_prueba). Nunca lanza. */
export async function cancelarSuscripcionesDePrueba(cliente: string): Promise<number> {
  try {
    if (!cliente.startsWith('cus_')) return 0;
    const l = await stripe('GET', '/subscriptions', { customer: cliente, status: 'all', limit: 20 });
    const vivas = (l.data as ObjetoStripe[]).filter((x) => x.metadata?.dk_prueba === '1' && !['canceled', 'incomplete_expired'].includes(x.status));
    for (const s of vivas) await stripe('DELETE', `/subscriptions/${encodeURIComponent(s.id)}`).catch(() => {});
    return vivas.length;
  } catch { return 0; }
}

export async function suscripcionesVivas(cliente: string): Promise<ObjetoStripe[]> {
  if (!cliente.startsWith('cus_')) return [];
  const l = await stripe('GET', '/subscriptions', { customer: cliente, status: 'all', limit: 20 });
  return (l.data as ObjetoStripe[]).filter((x) => ['active', 'trialing', 'past_due', 'unpaid'].includes(x.status) && !x.cancel_at_period_end);
}

/**
 * Baja desde el Admin: cancela al final del periodo TODAS las suscripciones
 * vivas del cliente (plan, módulos mensuales, upgrade). Nunca lanza.
 */
export async function cancelarTodoAlFinalDelPeriodo(cliente: string): Promise<{ ok: true; finPeriodo: number | null; n: number } | { ok: false; error: string }> {
  try {
    const vivas = await suscripcionesVivas(cliente);
    if (!vivas.length) return { ok: false, error: `El cliente ${cliente} no tiene suscripciones activas en Stripe` };
    let fin: number | null = null;
    for (const s of vivas) {
      const r = await cancelarAlFinalDelPeriodo(s.id);
      if (!r.ok) return r;
      fin = Math.max(fin ?? 0, r.finPeriodo ?? 0) || null;
    }
    return { ok: true, finPeriodo: fin, n: vivas.length };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Anular una baja (Central, 0061): vuelve a activar la renovación de las
 * suscripciones que tenían la cancelación programada. Nunca lanza.
 */
export async function reanudarTodo(cliente: string): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  try {
    if (!cliente.startsWith('cus_')) return { ok: true, n: 0 };
    const l = await stripe('GET', '/subscriptions', { customer: cliente, status: 'all', limit: 20 });
    const pendientes = (l.data as ObjetoStripe[]).filter((x) => ['active', 'trialing', 'past_due'].includes(x.status) && x.cancel_at_period_end);
    for (const s of pendientes) await stripe('POST', `/subscriptions/${encodeURIComponent(s.id)}`, { cancel_at_period_end: false });
    return { ok: true, n: pendientes.length };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Portal de cliente de Stripe: cambiar la tarjeta y descargar las facturas. */
export async function urlPortalCliente(cliente: string, volver: string): Promise<string> {
  return (await stripe('POST', '/billing_portal/sessions', { customer: cliente, return_url: volver, locale: 'es' })).url as string;
}

// ─────────────────────────────────────────────────────────────
// Webhook
// ─────────────────────────────────────────────────────────────

/**
 * Firma de Stripe (docs.stripe.com/webhooks#verify-manually): cabecera
 * `t=…,v1=…`, HMAC-SHA256 de `${t}.${cuerpo}` con el secreto whsec_ tal cual.
 * Tolerancia de 5 minutos contra repeticiones.
 */
export function firmaWebhookValida(cuerpo: string, cabecera: string | null, secreto: string, toleranciaS = 300): boolean {
  if (!cabecera) return false;
  const partes = cabecera.split(',').map((p) => p.split('='));
  const t = partes.find(([k]) => k === 't')?.[1];
  const firmas = partes.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !firmas.length || Math.abs(Date.now() / 1000 - Number(t)) > toleranciaS) return false;
  const esperada = Buffer.from(createHmac('sha256', secreto).update(`${t}.${cuerpo}`).digest('hex'));
  return firmas.some((f) => {
    const b = Buffer.from(f ?? '');
    return b.length === esperada.length && timingSafeEqual(b, esperada);
  });
}
