/**
 * Las tres puertas de DKitchen (0138, 09/12/2026 · decisión de Alex): nunca se mezclan.
 *  · Central   → solo el equipo de DKitchen. dkitchencorporate.es/central/entrar
 *  · Mi Agencia → solo licenciados de Agencia DKitchen. agencia.dkitchencorporate.es/entrar (sesión propia: otro subdominio)
 *  · Admin     → los restaurantes. dkitchencorporate.es/panel/iniciar-sesion
 * El servidor (proxy de /api/auth) niega la sesión a quien entra por una puerta que no es la suya y anota cada intento.
 */
export type Puerta = 'central' | 'agencia' | 'admin';

export const DOMINIO = 'dkitchencorporate.es';
export const HOST_AGENCIA = `agencia.${DOMINIO}`;
export const URL_PRINCIPAL = `https://${DOMINIO}`;
export const URL_AGENCIA = `https://${HOST_AGENCIA}`;

export const ENTRADA: Record<Puerta, string> = {
  central: '/central/entrar',
  agencia: '/entrar',
  admin: '/panel/iniciar-sesion',
};

/** Dirección completa de cada puerta (para correos y avisos). */
export const ENTRADA_COMPLETA: Record<Puerta, string> = {
  central: `${URL_PRINCIPAL}${ENTRADA.central}`,
  agencia: `${URL_AGENCIA}${ENTRADA.agencia}`,
  admin: `${URL_PRINCIPAL}${ENTRADA.admin}`,
};

export const NOMBRE_PUERTA: Record<Puerta, string> = { central: 'Central', agencia: 'Mi Agencia', admin: 'Admin' };

export const esHostAgencia = (host: string | null | undefined) => (host ?? '').toLowerCase().split(':')[0] === HOST_AGENCIA;

/** Mensaje para quien llama a la puerta equivocada. */
export function mensajePuertaEquivocada(suya: Puerta): string {
  if (suya === 'agencia') return `Esta entrada no es la tuya. Los licenciados entran por ${HOST_AGENCIA}/entrar.`;
  if (suya === 'central') return 'Esta entrada no es la tuya. El equipo de DKitchen entra por la entrada de Central.';
  return `Esta entrada no es la tuya. Los restaurantes entran por ${DOMINIO}/panel/iniciar-sesion.`;
}
