'use server';

import { cookies, headers } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { exigirSocio } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { asegurarCliente, crearFacturaUnica, enCuenta, refPago, stripe } from '@/lib/payments/stripe';
import { enviarCorreoInterno, escaparHtml, filasCorreo } from '@/lib/email';
import { miLicencia } from '@/lib/licencia-cobro';

/**
 * Cobro del licenciado (0136 · contrato de licencia v3, cláusulas 4.2, 5.3 y 6).
 * Su pasarela es SU cuenta Stripe (Standard): la abre y la completa él en Stripe con sus datos.
 * DKitchen nunca ve sus credenciales ni toca su dinero; solo guarda el id de la cuenta (acct_…).
 */

async function origen(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'dkitchencorporate.es';
  return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`;
}

/** Abre (o retoma) el alta de su Stripe y le lleva a la página de Stripe para completarla. */
export async function conectarStripeAction() {
  const jwt = await exigirSocio();
  const lic = await miLicencia(jwt);
  if (!lic || lic.estado !== 'activa') redirect('/socio/cobro?e=licencia');
  let destino = '';
  try {
    let cuenta = lic.stripe_cuenta;
    if (!cuenta) {
      const a = await stripe('POST', '/accounts', {
        type: 'standard', country: 'ES', email: lic.email, default_currency: 'eur',
        business_profile: { product_description: 'Servicios digitales para hostelería (Agencia DKitchen)' },
        metadata: { dk_licencia: lic.id, dk_codigo: lic.codigo },
      }, `dk-cuenta-licencia-${lic.id}`);
      cuenta = await comoCliente(jwt, async (c) => (await c.query<{ v: string }>('SELECT dk.licencia_fijar_cuenta($1) AS v', [String(a.id)])).rows[0].v);
    }
    const base = await origen();
    const enlace = await stripe('POST', '/account_links', {
      account: cuenta!, type: 'account_onboarding',
      refresh_url: `${base}/socio/cobro?reintentar=1`, return_url: `${base}/socio/cobro?vuelta=1`,
    });
    destino = String(enlace.url);
  } catch (e) {
    console.error('Cobro: no se pudo abrir el alta de Stripe del licenciado', e);
    redirect('/socio/cobro?e=stripe');
  }
  redirect(destino);
}

/** Domiciliar la tarjeta con la que DKitchen le carga la tarifa de uso (5.3). Página segura de Stripe. */
export async function domiciliarTarjetaAction() {
  const jwt = await exigirSocio();
  const lic = await miLicencia(jwt);
  if (!lic?.stripe_cliente) redirect('/socio/cobro?e=cliente');
  let destino = '';
  try {
    const base = await origen();
    const s = await stripe('POST', '/checkout/sessions', {
      mode: 'setup', customer: lic.stripe_cliente!, currency: 'eur', payment_method_types: ['card'], locale: 'es',
      success_url: `${base}/socio/cobro?tarjeta={CHECKOUT_SESSION_ID}`, cancel_url: `${base}/socio/cobro`,
      metadata: { dk_licencia: lic.id, uso: 'tarifa-uso' },
    });
    destino = String(s.url);
  } catch (e) {
    console.error('Cobro: no se pudo abrir la domiciliación', e);
    redirect('/socio/cobro?e=tarjeta');
  }
  redirect(destino);
}

const PASARELAS = { sumup: 'SumUp', revolut: 'Revolut Business', kungfupay: 'KungfuPay', otra: 'Otra' } as const;

/** Solicitar otra pasarela además de Stripe: la revisa dirección; si se aprueba, se liquida en la factura mensual. */
export async function pedirPasarelaAction(formulario: FormData) {
  const jwt = await exigirSocio();
  const pasarela = String(formulario.get('pasarela') ?? '') as keyof typeof PASARELAS;
  const detalle = String(formulario.get('detalle') ?? '').trim().slice(0, 600);
  if (!(pasarela in PASARELAS)) redirect('/socio/cobro?e=pasarela');
  const lic = await miLicencia(jwt);
  if (!lic) redirect('/socio/cobro?e=licencia');
  try {
    await comoCliente(jwt, (c) => c.query('SELECT dk.licencia_pedir_pasarela($1, $2)', [pasarela, detalle]));
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    console.error('Cobro: no se pudo guardar la solicitud de pasarela', e);
    redirect(`/socio/cobro?e=${/pendientes/.test(m) ? 'muchas' : 'pasarela'}`);
  }
  await enviarCorreoInterno(`LICENCIADO PIDE PASARELA: ${PASARELAS[pasarela]} · ${lic.nombre}`,
    `<p>${escaparHtml(lic.nombre)} (código ${escaparHtml(lic.codigo)}) quiere cobrar también con <strong>${escaparHtml(PASARELAS[pasarela])}</strong>.</p>${filasCorreo([
      ['Correo', lic.email], ['Licencia', lic.plan], ['Su Stripe', lic.cobro_listo ? 'conectado y activo' : lic.stripe_cuenta ? 'empezado, sin terminar' : 'sin conectar'], ['Detalle', detalle || '—']])}
     <p>Si se aprueba, lo que cobre por esa pasarela se declara en Mi Agencia y se liquida en su factura mensual de la tarifa de uso.</p>`).catch((e) => console.error('Cobro: aviso de pasarela no enviado', e));
  redirect('/socio/cobro?ok=pasarela');
}

/**
 * Prueba de cobro de 1 € (IVA incluido) en SU cuenta, pagada por él mismo en nuestra página de pago:
 * comprueba de punta a punta que su pasarela cobra a su nombre y que Mi Agencia lo ve al momento.
 * No da ningún alta ni cuenta para la tarifa de uso. Puede devolvérsela desde su panel de Stripe.
 */
export async function probarCobroAction() {
  const jwt = await exigirSocio();
  const lic = await miLicencia(jwt);
  if (!lic?.stripe_cuenta || !lic.cobro_listo) redirect('/socio/cobro?e=sincobro');
  let r = '';
  try {
    r = await enCuenta(lic.stripe_cuenta, async () => {
      const cliente = await asegurarCliente({ email: lic.email, nombre: lic.nombre });
      const id = await crearFacturaUnica(cliente, [{ producto: 'dk_prueba_cobro', nombre: 'Prueba de cobro de la Plataforma', centimos: 100, ivaIncluido: true }],
        { producto: 'prueba-cobro', email: lic.email, destino: '/socio/cobro?prueba=1' }, 'Prueba de cobro de 1 € (Agencia DKitchen)');
      return refPago(id);
    });
  } catch (e) {
    console.error('Cobro: no se pudo preparar la prueba de 1 €', e);
    redirect('/socio/cobro?e=prueba');
  }
  redirect(`/pago?r=${encodeURIComponent(r)}`);
}

/** ¿Está activa la conexión de cuentas Stripe ya existentes? (id de cliente de Connect en STRIPE_CONNECT_CLIENT_ID) */
export async function conectarExistenteAction() {
  const jwt = await exigirSocio();
  const lic = await miLicencia(jwt);
  const id = process.env.STRIPE_CONNECT_CLIENT_ID;
  if (!lic || lic.estado !== 'activa') redirect('/socio/cobro?e=licencia');
  if (!id || lic.stripe_cuenta) redirect('/socio/cobro?e=stripe');
  const estado = randomBytes(24).toString('hex');
  (await cookies()).set('dk_oauth_stripe', estado, { path: '/socio/cobro', maxAge: 30 * 60, httpOnly: true, secure: true, sameSite: 'lax' });
  const q = new URLSearchParams({ response_type: 'code', client_id: id, scope: 'read_write', state: estado,
    redirect_uri: `${await origen()}/socio/cobro/oauth`, 'stripe_user[email]': lic.email, 'stripe_user[country]': 'ES' });
  redirect(`https://connect.stripe.com/oauth/authorize?${q}`);
}

/** Datos fiscales del licenciado (0140): salen como proveedor en cada contrato automático de sus clientes. */
export async function guardarFiscalAction(formulario: FormData) {
  const jwt = await exigirSocio();
  const dato = (k: string) => String(formulario.get(k) ?? '').trim();
  let error: string | null = null;
  try {
    await comoCliente(jwt, (c) => c.query('SELECT dk.licencia_fiscal_guardar($1, $2, $3)', [dato('nombre'), dato('nif'), dato('domicilio')]));
  } catch (e) {
    const m = (e as { code?: string; message?: string });
    error = m.code === '22023' && m.message ? m.message : 'Inténtalo de nuevo en unos minutos';
    if (m.code !== '22023') console.error('Cobro: no se pudieron guardar los datos fiscales', e);
  }
  // 10/12: los mismos datos completan su contrato de licencia y las facturas que DKitchen le emite.
  if (!error) {
    try {
      const [lic, f] = await Promise.all([miLicencia(jwt), comoCliente(jwt, async (c) => (await c.query<{ f: { nombre: string; nif: string; domicilio: string } | null }>('SELECT dk.licencia_fiscal_mia() AS f')).rows[0]?.f ?? null)]);
      if (lic?.stripe_cliente && f?.nif) {
        await stripe('POST', `/customers/${lic.stripe_cliente}`, {
          name: f.nombre, address: { line1: f.domicilio, country: 'ES' },
          invoice_settings: { custom_fields: [{ name: 'NIF', value: f.nif }] },
          metadata: { nif: f.nif, razon_social: f.nombre },
        });
      }
    } catch (e) { console.error('Cobro: los datos fiscales no se copiaron a su ficha de Stripe', e); }
  }
  if (error) redirect(`/socio/cobro?e=fiscal&m=${encodeURIComponent(error)}#fiscal`);
  redirect('/socio/cobro?ok=fiscal#fiscal');
}
