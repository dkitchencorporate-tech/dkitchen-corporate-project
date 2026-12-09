import 'server-only';
import { comoAprovisionamiento } from '@/lib/db';
import { enCuenta } from '@/lib/payments/stripe';

/**
 * Cuenta Stripe del licenciado (0136, 09/12/2026 · contrato de licencia v3, cláusulas 6.1 y 6.3).
 * - Venta nueva con el código de un licenciado que ya tiene su cobro conectado → se cobra en SU cuenta.
 * - Local que ya es cliente de un licenciado → sus cambios de plan, servicios, portal y bajas, en esa cuenta.
 * Nunca lanza: ante cualquier fallo devuelve null y el cobro sigue en la cuenta de DKitchen (y avisa en el registro).
 */
export async function cuentaDeVendedor(codigo: string | null | undefined): Promise<string | null> {
  if (!codigo) return null;
  try {
    return (await comoAprovisionamiento((c) => c.query<{ c: string | null }>('SELECT dk.cuenta_cobro_de_vendedor($1) AS c', [codigo]))).rows[0]?.c ?? null;
  } catch (e) { console.error('Licencia: no se pudo leer la cuenta de cobro del vendedor', e); return null; }
}

export async function cuentaDeRestaurante(restauranteId: string | null | undefined): Promise<string | null> {
  if (!restauranteId) return null;
  try {
    return (await comoAprovisionamiento((c) => c.query<{ c: string | null }>('SELECT dk.cuenta_cobro_de_restaurante($1::uuid) AS c', [restauranteId]))).rows[0]?.c ?? null;
  } catch (e) { console.error('Licencia: no se pudo leer la cuenta de cobro del local', e); return null; }
}

/** Ejecuta `fn` en la cuenta del vendedor (si tiene su cobro conectado) o en la de DKitchen. */
export async function enCuentaDeVendedor<T>(codigo: string | null | undefined, fn: () => Promise<T>): Promise<T> {
  return enCuenta(await cuentaDeVendedor(codigo), fn);
}

/** Ejecuta `fn` en la cuenta donde vive el cliente de Stripe de ese local. */
export async function enCuentaDeRestaurante<T>(restauranteId: string | null | undefined, fn: () => Promise<T>): Promise<T> {
  return enCuenta(await cuentaDeRestaurante(restauranteId), fn);
}
