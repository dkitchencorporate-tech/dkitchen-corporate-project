import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { exigirSocio } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { comprobarVuelta } from '@/lib/licencia-cobro';

export const runtime = 'nodejs';

/**
 * Vuelta de «Ya tengo cuenta de Stripe» (0136): el licenciado ha autorizado en Stripe que la Plataforma cree
 * cobros en SU cuenta ya existente. Stripe nos da el id de la cuenta (acct_…); nunca sus claves.
 */
export async function GET(request: Request) {
  const jwt = await exigirSocio();
  const url = new URL(request.url);
  const ir = (q: string) => NextResponse.redirect(new URL(`/socio/cobro?${q}`, url.origin));
  const jar = await cookies();
  const esperado = jar.get('dk_oauth_stripe')?.value;
  jar.delete('dk_oauth_stripe');
  if (url.searchParams.get('error')) return ir('e=cancelado');
  const code = url.searchParams.get('code') ?? '';
  if (!esperado || url.searchParams.get('state') !== esperado || !/^ac_[A-Za-z0-9]+$/.test(code)) return ir('e=stripe');
  try {
    const r = await fetch('https://connect.stripe.com/oauth/token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code }),
      cache: 'no-store',
    });
    const j = await r.json();
    const cuenta = String(j.stripe_user_id ?? '');
    if (!r.ok || !/^acct_[A-Za-z0-9]+$/.test(cuenta)) throw new Error(j.error_description ?? 'sin cuenta');
    const fijada = await comoCliente(jwt, async (c) => (await c.query<{ v: string }>('SELECT dk.licencia_fijar_cuenta($1) AS v', [cuenta])).rows[0]?.v);
    if (fijada !== cuenta) return ir('e=otra');
    await comprobarVuelta(jwt).catch(() => {});
    return ir('vuelta=1');
  } catch (e) {
    console.error('Cobro: no se pudo conectar la cuenta Stripe existente', e);
    return ir('e=stripe');
  }
}
