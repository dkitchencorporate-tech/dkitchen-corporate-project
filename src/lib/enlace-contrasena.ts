import { URL_PRINCIPAL, type Puerta } from '@/lib/puertas';

/**
 * Enlace del correo «Crea tu contraseña de DKitchen» (10/12/2026). El de Neon Auth
 * (…/reset-password/<clave>?callbackURL=https%3A%2F%2F…%2Fagencia) llegaba cortado en la última barra y la página no
 * abría. Aquí se saca la clave de un solo uso y se monta la dirección final, sin pasos intermedios ni nada codificado.
 */
export function enlaceDeContrasena(urlNeon: string, puerta: Puerta): string | null {
  const clave = /\/reset-password\/([A-Za-z0-9_-]{16,128})(?:[/?#]|$)/.exec(urlNeon)?.[1]
    ?? /[?&]token=([A-Za-z0-9_-]{16,128})(?:[&#]|$)/.exec(urlNeon)?.[1];
  return clave ? `${URL_PRINCIPAL}/panel/nueva-contrasena${puerta === 'admin' ? '' : `/${puerta}`}?token=${clave}` : null;
}

/** La puerta que pidió quien lanzó el correo, leída del enlace de Neon (por si la base no responde). */
export function puertaDelEnlace(urlNeon: string): Puerta {
  const m = /nueva-contrasena(?:%2F|\/)(agencia|central)/i.exec(urlNeon)?.[1]?.toLowerCase();
  return m === 'agencia' || m === 'central' ? m : 'admin';
}

const PARA: Record<Puerta, string> = {
  agencia: 'Con ella entras en Mi Agencia, tu zona privada de Agencia DKitchen (agencia.dkitchencorporate.es), y en la Academia. En otro correo tienes tu bienvenida con los pasos siguientes.',
  central: 'Con ella entras en Central y en la Academia.',
  admin: 'Con ella entras en tu Admin de DKitchen.',
};

export function textoDeContrasena(puerta: Puerta): string {
  return `Pulsa el botón para elegir la contraseña de tu cuenta de DKitchen (la de este correo). ${PARA[puerta]} Si ya tenías una contraseña, esta la sustituye.`;
}
