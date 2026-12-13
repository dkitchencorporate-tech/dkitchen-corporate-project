import { comoVisitante } from '@/lib/db';
import { claveDeLimite, ipDeLaPeticion, limiteSuperado } from '@/lib/limite-frecuencia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Botón «Quiero esta app» de las apps de muestra (0146, 13/12/2026): /quiero/<slug> lleva a la
 * propuesta de ese negocio y lo anota en su ficha. Sin propuesta, a la página de Signature.
 */
const SITIO = process.env.NEXT_PUBLIC_SITE_URL || 'https://dkitchencorporate.es';
const sinCache = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.toLowerCase();
  let token: string | null = null;
  if (/^[a-z0-9-]{2,60}$/.test(slug) && !(await limiteSuperado(claveDeLimite('quiero-app', ipDeLaPeticion(req)), 30, 60).catch(() => false))) {
    token = await comoVisitante(async (c) => (await c.query<{ t: string | null }>('SELECT dk.propuesta_app_de_marca($1) AS t', [slug])).rows[0]?.t ?? null).catch(() => null);
  }
  const destino = token && /^[0-9a-f]{32}$/.test(token) ? `${SITIO}/propuesta/${token}/accion?a=desde` : `${SITIO}/signature`;
  return new Response(null, { status: 302, headers: { ...sinCache, Location: destino } });
}
