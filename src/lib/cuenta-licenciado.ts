import 'server-only';
import { comoAprovisionamiento } from '@/lib/db';
import { enCuenta } from '@/lib/payments/stripe';

/** Alta con el código de un licenciado que aún no puede vender (0137): sin cobro listo, sin prueba de 1 € o sin certificado. */
export class VendedorSinHabilitar extends Error {
  constructor() { super('Este enlace de alta todavía no está activo. Avisa a la persona que te lo envió: en cuanto termine su activación te mandará uno listo para usar.'); this.name = 'VendedorSinHabilitar'; }
}

/** Si el error es de un licenciado sin habilitar, la respuesta para el navegador (409); si no, null. */
export function respuestaVendedor(error: unknown): Response | null {
  return error instanceof VendedorSinHabilitar ? Response.json({ error: error.message }, { status: 409 }) : null;
}

/**
 * Cuenta Stripe del licenciado (0136-0137, 09/12/2026 · contrato de licencia v3, cláusulas 6.1 y 6.3).
 * - Código de un licenciado habilitado (cobro listo + prueba de 1 € + certificado) → se cobra en SU cuenta.
 * - Código de un licenciado sin habilitar → VendedorSinHabilitar: no se crea ningún cobro (ni en su cuenta ni en la de DKitchen).
 * - Sin código, o código del equipo de DKitchen → cuenta de DKitchen (null).
 * Si la base no responde y hay código, falla cerrado: nunca se cobra a ciegas en la cuenta equivocada.
 */
export async function cuentaDeVendedor(codigo: string | null | undefined): Promise<string | null> {
  if (!codigo) return null;
  const r = (await comoAprovisionamiento((c) => c.query<{ v: { licencia: boolean; cuenta: string | null; habilitada: boolean } }>('SELECT dk.cobro_de_vendedor($1) AS v', [codigo]))).rows[0]?.v;
  if (!r) throw new Error('No se pudo comprobar el código del vendedor.');
  if (r.licencia && (!r.habilitada || !r.cuenta)) throw new VendedorSinHabilitar();
  return r.licencia ? r.cuenta : null;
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
