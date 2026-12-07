import { CODIGO_VENDEDOR, COOKIE_VENDEDOR } from '@/lib/socio-codigo';
import { codigoValido } from '@/lib/socio';

/**
 * Web dual (07/12/2026, orden maestra de Alex): el hostelero que entra por el enlace de un
 * licenciado (?v=CODIGO) es 100 % de ese licenciado. El navegador manda el código en la
 * cabecera x-dk-vendedor (CapturaVendedor) y, si aceptó cookies, también va en la cookie dk_v.
 * Solo se devuelve un código que la base reconoce como vendedor activo.
 */
export async function vendedorDeLaPeticion(request: Request): Promise<string | null> {
  const cabecera = (request.headers.get('x-dk-vendedor') ?? '').trim().toUpperCase();
  const cookie = (request.headers.get('cookie') ?? '').match(new RegExp(`(?:^|; )${COOKIE_VENDEDOR}=([A-Z0-9]{3,12})`));
  const codigo = CODIGO_VENDEDOR.test(cabecera) ? cabecera : cookie ? cookie[1] : null;
  if (!codigo) return null;
  try { return (await codigoValido(codigo)) ? codigo : null; } catch { return null; }
}

/** Prefijo visible en avisos y proyectos de Central para que la atribución no se pierda. */
export const prefijoVendedor = (v: string | null) => (v ? `[VENDEDOR ${v}] ` : '');
