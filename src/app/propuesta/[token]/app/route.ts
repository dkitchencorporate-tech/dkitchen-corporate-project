import { cookies, headers } from 'next/headers';
import { comoVisitante } from '@/lib/db';
import { identidadActual } from '@/lib/sesion';
import { esRobot } from '@/lib/robots-vista';
import { huellaRed } from '@/lib/red-equipo';
import { COOKIE_PUESTA } from '@/lib/socio-codigo';
import { COOKIE_EQUIPO } from '@/lib/equipo-movil';

export const dynamic = 'force-dynamic';

/**
 * Propuesta de app (0145, 13/12/2026): carta de Alex para un negocio con su app de muestra ya montada.
 * El HTML vive solo en la base (el repo es público). Misma llave y mismo contador que /propuesta/<token>:
 * las sesiones del equipo, ?preview=1 y los robots nunca cuentan como vista.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const cab = await headers();
  const [identidad, jar] = await Promise.all([identidadActual().catch(() => null), cookies().catch(() => null)]);
  const preview = new URL(req.url).searchParams.get('preview') === '1';
  const esInterno = Boolean(identidad) || preview || Boolean(jar?.get(COOKIE_PUESTA)?.value) || Boolean(jar?.get(COOKIE_EQUIPO)?.value);
  const contar = !esInterno && !esRobot(cab.get('user-agent'));
  const html = /^[0-9a-f]{32}$/.test(token)
    ? await comoVisitante(async (c) => (await c.query<{ h: string | null }>('SELECT dk.propuesta_app_ver($1, $2, $3) AS h', [token, contar, huellaRed(cab)])).rows[0]?.h ?? null).catch(() => null)
    : null;
  const cabeceras = { 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
  if (!html) return new Response('No encontrado', { status: 404, headers: { ...cabeceras, 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(html, { status: 200, headers: { ...cabeceras, 'Content-Type': 'text/html; charset=utf-8' } });
}
