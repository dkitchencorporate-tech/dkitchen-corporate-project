import { propuestaAlianza } from '@/lib/alianzas';

export const dynamic = 'force-dynamic';

/**
 * Propuesta de alianza (0132): página secreta por clave, sin indexar ni cachear en público.
 * El HTML lo genera Agente DK y vive solo en la base; aquí no hay ningún dato de la alianza.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const html = await propuestaAlianza(clave).catch(() => null);
  const cabeceras = {
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
  };
  if (!html) return new Response('No encontrado', { status: 404, headers: { ...cabeceras, 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(html, { status: 200, headers: { ...cabeceras, 'Content-Type': 'text/html; charset=utf-8' } });
}
