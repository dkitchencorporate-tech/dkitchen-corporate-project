import 'server-only';
import { cache } from 'react';
import { comoAprovisionamiento, comoCliente } from '@/lib/db';
import { stripe } from '@/lib/payments/stripe';

export interface MiLicencia {
  id: string; plan: 'vitalicia' | 'pro'; estado: string; codigo: string; nombre: string; email: string;
  stripe_cuenta: string | null; cobro_listo: boolean; tarjeta_lista: boolean;
  stripe_cliente: string | null; stripe_suscripcion: string | null;
  garantia_hasta: string; pagado_en: string; prueba_cobro_en: string | null;
  pasarelas: { pasarela: string; detalle: string; estado: string; respuesta: string | null; creado_en: string }[];
  liquidaciones: { periodo: string; base: number; tarifa: number; estado: string; factura: string | null; detalle: { porCategoria?: Record<string, { base: number; pct: number; tarifa: number }> } }[];
}

/** La licencia del socio con sesión y 2FA (dk.licencia_mia, 0136). null = no es licenciado (o no hay base). */
export async function miLicencia(jwt: string): Promise<MiLicencia | null> {
  try {
    return (await comoCliente(jwt, async (c) => (await c.query<{ l: MiLicencia | null }>('SELECT dk.licencia_mia() AS l')).rows[0]?.l ?? null));
  } catch (e) {
    console.error('Licencia: no se pudo leer la licencia del socio', e);
    return null;
  }
}

/** Cómo ve un cliente la cuenta de Stripe del licenciado: en la factura, en el recibo y en el extracto del banco. */
export interface CaraStripe { nombre: string | null; concepto: string | null; web: string | null; telefono: boolean; correo: boolean; manual: boolean }

/** Solo lectura (10/12/2026): quien conecta una cuenta antigua suele arrastrar el nombre y la web de otro negocio. */
export async function caraDeSuStripe(cuenta: string): Promise<CaraStripe | null> {
  const a = await stripe('GET', `/accounts/${cuenta}`).catch(() => null);
  if (!a) return null;
  return {
    nombre: a.business_profile?.name || a.settings?.dashboard?.display_name || null,
    concepto: a.settings?.payments?.statement_descriptor || null,
    web: a.business_profile?.url || null,
    telefono: Boolean(a.business_profile?.support_phone), correo: Boolean(a.business_profile?.support_email),
    manual: a.settings?.payouts?.schedule?.interval === 'manual',
  };
}

/** Comprobación al volver de Stripe (alta o tarjeta). Solo lectura en Stripe + anotación en la base. */
export async function comprobarVuelta(jwt: string, sesionTarjeta?: string): Promise<void> {
  const lic = await miLicencia(jwt);
  if (!lic) return;
  if (lic.stripe_cuenta) {
    const a = await stripe('GET', `/accounts/${lic.stripe_cuenta}`).catch(() => null);
    if (a) await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_marcar_cobro($1, $2)', [lic.stripe_cuenta, a.charges_enabled === true && a.details_submitted === true]));
  }
  if (lic.stripe_cliente) {
    let pm: string | null = null;
    if (sesionTarjeta && /^cs_[A-Za-z0-9_]+$/.test(sesionTarjeta)) {
      const s = await stripe('GET', `/checkout/sessions/${sesionTarjeta}`, { expand: ['setup_intent'] }).catch(() => null);
      if (s?.customer === lic.stripe_cliente && s.setup_intent?.status === 'succeeded') pm = String(s.setup_intent.payment_method);
    }
    const cli = await stripe('GET', `/customers/${lic.stripe_cliente}`).catch(() => null);
    let actual: string | null = cli?.invoice_settings?.default_payment_method ?? null;
    // Licencia Pro: la tarjeta de su cuota ya vale para la tarifa (sin pedirla otra vez).
    if (!pm && !actual && lic.stripe_suscripcion) {
      const sub = await stripe('GET', `/subscriptions/${lic.stripe_suscripcion}`).catch(() => null);
      pm = sub?.default_payment_method ?? null;
    }
    if (pm && pm !== actual) {
      await stripe('POST', `/customers/${lic.stripe_cliente}`, { invoice_settings: { default_payment_method: pm } });
      actual = pm;
    }
    await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_marcar_tarjeta($1, $2)', [lic.id, Boolean(actual)]));
  }
}

/** Ruta del licenciado (0137): cobro listo + prueba de 1 € + certificado de la Academia. Sin las tres, no vende. */
export interface RutaLicencia {
  cobro: boolean; prueba: boolean; fiscal: boolean; lecciones: number; tests: number; escenarios: number;
  repaso: { completos: number; racha: number; hoy: number };
  certificada_en: string | null; certificada_por: string | null; activa: boolean; habilitada: boolean;
  /** 0142: Código de conducta aceptado (último paso) y suspensión de la licencia. */
  conducta?: boolean; conducta_version?: string | null; suspendida?: boolean; suspension_motivo?: string | null;
}

/** La ruta del licenciado con sesión (y sella el certificado si ya lo cumple todo). null = no es licenciado. */
export const miRuta = cache(async (jwt: string): Promise<RutaLicencia | null> =>
  comoCliente(jwt, async (c) => (await c.query<{ r: RutaLicencia | null }>('SELECT dk.licencia_mi_ruta() AS r')).rows[0]?.r ?? null));

/** La licencia para pintar (menú, panel y cuenta): una sola lectura por página. Cobro usa miLicencia, que relee al volver de Stripe. */
export const miLicenciaVista = cache(miLicencia);

/** Para las zonas cerradas: la ruta si es un licenciado que aún no puede vender; null si puede pasar. */
export async function rutaSiBloqueada(jwt: string): Promise<RutaLicencia | null> {
  const r = await miRuta(jwt);
  return r && !r.habilitada ? r : null;
}
