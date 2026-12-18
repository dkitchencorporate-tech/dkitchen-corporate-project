import { NextResponse } from 'next/server';
import { stripe, tipoIvaIncluido, type ObjetoStripe } from '@/lib/payments/stripe';

/**
 * Cuota de la app de Néstor Pizzas (18/12/2026, decisión de Alex): todo desde SU panel, sin enlaces.
 * - GET  → estado de la cuota (alta, próximo cobro, cuotas pendientes y días de retraso).
 * - POST {accion:'activar'} → página de pago de Stripe: cobra el mes en curso y deja la tarjeta (o SEPA)
 *   domiciliada para el día 1 de cada mes. Pide nombre fiscal, dirección y NIF para la factura.
 * - POST {accion:'portal'}  → portal de Stripe del cliente (facturas, cambiar tarjeta o pasar a SEPA).
 * Solo el administrador de la app de Néstor: se comprueba su sesión en SU Supabase (is_admin).
 * No se corta nada por impago: Stripe reintenta y el panel enseña el retraso (Alex se reúne a la 3.ª).
 */
export const runtime = 'nodejs';

const PRECIO = 'price_1UnmmKClTQ59gNYfIXKOc3ap'; // «Cuota Néstor Pizzas», 69 € IVA incluido, mensual
const IMPORTE = 6900;
const PRODUCTO = 'cuota-nestor';
const ORIGEN = /^https:\/\/((www\.)?nestorpizzas\.es|nestorpizza(-[a-z0-9-]+)?-architect-project\.vercel\.app)$/;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function cabeceras(origen: string | null): Record<string, string> {
  return origen && ORIGEN.test(origen)
    ? { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' }
    : { Vary: 'Origin' };
}
const json = (o: string | null, cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: cabeceras(o) });

export function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: cabeceras(request.headers.get('origin')) });
}

/** La sesión del panel de Néstor: válida y de un administrador. */
async function esAdminNestor(request: Request): Promise<boolean> {
  const url = process.env.NESTOR_SUPABASE_URL, anon = process.env.NESTOR_SUPABASE_ANON_KEY;
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!url || !anon || !token) return false;
  const h = { apikey: anon, Authorization: `Bearer ${token}` };
  const u = await fetch(`${url}/auth/v1/user`, { headers: h, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!u.ok) return false;
  const id = String((await u.json())?.id ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return false;
  const p = await fetch(`${url}/rest/v1/profiles?id=eq.${id}&select=is_admin`, { headers: h, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  return p.ok && (await p.json())?.[0]?.is_admin === true;
}

/** La suscripción de la cuota: la más reciente que no esté cancelada. */
async function suscripcion(): Promise<ObjetoStripe | null> {
  const r = await stripe('GET', '/subscriptions/search', { query: `metadata['producto']:'${PRODUCTO}'`, limit: 10 });
  const vivas = (r.data as ObjetoStripe[]).filter((s) => !['canceled', 'incomplete_expired'].includes(s.status));
  return vivas.sort((a, b) => b.created - a.created)[0] ?? null;
}

/** Día 1 del mes siguiente a las 09:00 de Madrid (08:00 UTC en invierno; 07:00 en verano no importa para el día). */
const primeroDelMes = (anio: number, mes: number) => Math.floor(Date.UTC(anio, mes, 1, 8) / 1000);

export async function GET(request: Request) {
  const o = request.headers.get('origin');
  if (!(await esAdminNestor(request).catch(() => false))) return json(o, { error: 'Sin acceso.' }, 401);
  try {
    const s = await suscripcion();
    if (!s) return json(o, { alta: false, importe: IMPORTE });
    const abiertas = (await stripe('GET', '/invoices', { subscription: s.id, status: 'open', limit: 12 })).data as ObjetoStripe[];
    const ahora = Date.now() / 1000;
    const pendientes = abiertas
      .map((f) => ({ importe: Number(f.amount_remaining ?? f.amount_due ?? 0), desde: Number(f.created), url: f.hosted_invoice_url ?? null }))
      .sort((a, b) => a.desde - b.desde);
    const item = s.items?.data?.[0];
    const proximo = s.status === 'trialing' ? Number(s.trial_end) : Number(item?.current_period_end ?? s.current_period_end ?? 0);
    return json(o, {
      alta: true,
      estado: s.status, // trialing | active | past_due | unpaid
      importe: IMPORTE,
      proximoCobro: proximo || null,
      pendientes: pendientes.map((p) => ({ importe: p.importe, desde: p.desde, url: p.url })),
      diasRetraso: pendientes.length ? Math.max(0, Math.floor((ahora - pendientes[0].desde) / 86400)) : 0,
    });
  } catch (e) {
    console.error('Cuota Néstor: estado', e);
    return json(o, { error: 'No se pudo leer el estado de la cuota.' }, 502);
  }
}

export async function POST(request: Request) {
  const o = request.headers.get('origin');
  if (!o || !ORIGEN.test(o)) return json(o, { error: 'Origen no permitido.' }, 403);
  if (!(await esAdminNestor(request).catch(() => false))) return json(o, { error: 'Sin acceso.' }, 401);
  let accion = '';
  try { accion = String((await request.json())?.accion ?? ''); } catch { /* vacío */ }
  const volver = `${o}/admin`;
  try {
    const s = await suscripcion();
    if (accion === 'portal') {
      if (!s?.customer) return json(o, { error: 'Todavía no has activado la cuota.' }, 409);
      const p = await stripe('POST', '/billing_portal/sessions', { customer: String(s.customer), return_url: volver, locale: 'es' });
      return json(o, { url: p.url });
    }
    if (accion !== 'activar') return json(o, { error: 'Acción no válida.' }, 400);
    if (s) return json(o, { error: 'La cuota ya está activada.' }, 409);

    // Hoy se paga el mes en curso; la domiciliación arranca el día 1 siguiente (si faltan menos de 3 días,
    // el siguiente se paga también hoy y arranca el otro día 1: Stripe pide al menos 2 días de margen).
    const hoy = new Date();
    const anio = hoy.getUTCFullYear(), mes = hoy.getUTCMonth();
    const lineas: Record<string, unknown>[] = [];
    const iva = await tipoIvaIncluido();
    const meses = [mes];
    let fin = primeroDelMes(anio, mes + 1);
    if (fin - Date.now() / 1000 < 3 * 86400) { meses.push(mes + 1); fin = primeroDelMes(anio, mes + 2); }
    for (const m of meses) {
      const d = new Date(Date.UTC(anio, m, 1));
      lineas.push({ price_data: { currency: 'eur', unit_amount: IMPORTE, tax_behavior: 'inclusive', product_data: { name: `Cuota de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()} · Néstor Pizzas` } }, quantity: 1, tax_rates: [iva] });
    }
    const sesion = await stripe('POST', '/checkout/sessions', {
      mode: 'subscription',
      locale: 'es',
      line_items: [{ price: PRECIO, quantity: 1, tax_rates: [iva] }, ...lineas],
      subscription_data: { trial_end: fin, description: 'Cuota mensual de la app de Néstor Pizzas', metadata: { producto: PRODUCTO, cliente: 'nestor' } },
      metadata: { producto: PRODUCTO, cliente: 'nestor' },
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      payment_method_collection: 'always',
      payment_method_configuration: 'pmc_1UNczqClTQ59gNYfoxDik6a3', // la de Ajustes → Métodos de pago (tarjeta, SEPA, Link, carteras)
      managed_payments: { enabled: false },
      success_url: `${volver}?cuota=ok`,
      cancel_url: `${volver}?cuota=cancelada`,
    });
    return json(o, { url: sesion.url });
  } catch (e) {
    console.error('Cuota Néstor: POST', e);
    return json(o, { error: 'No se pudo abrir el pago. Inténtalo en unos minutos.' }, 502);
  }
}
