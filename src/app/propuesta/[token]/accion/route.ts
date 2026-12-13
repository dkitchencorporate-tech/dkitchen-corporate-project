import { cookies, headers } from 'next/headers';
import { comoVisitante } from '@/lib/db';
import { identidadActual } from '@/lib/sesion';
import { esRobot } from '@/lib/robots-vista';
import { huellaRed } from '@/lib/red-equipo';
import { COOKIE_PUESTA } from '@/lib/socio-codigo';
import { COOKIE_EQUIPO } from '@/lib/equipo-movil';
import { claveDeLimite, ipDeLaPeticion, limiteSuperado } from '@/lib/limite-frecuencia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Decisiones de la propuesta de app (0146, 13/12/2026): ver la app, pagar, WhatsApp o pedir reunión.
 * Cada clic real queda en el historial de la ficha del negocio en Central (dk.propuesta_app_accion);
 * el equipo, ?preview=1 y los robots no cuentan. Los destinos son fijos: nunca se redirige a una URL recibida.
 */
const SITIO = process.env.NEXT_PUBLIC_SITE_URL || 'https://dkitchencorporate.es';
const CABECERAS = { 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
type Datos = { slug: string | null; nombre: string; telefono: string | null };

async function registrar(req: Request, token: string, accion: string, texto: string | null): Promise<Datos | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const cab = await headers();
  const [identidad, jar] = await Promise.all([identidadActual().catch(() => null), cookies().catch(() => null)]);
  const interno = Boolean(identidad) || new URL(req.url).searchParams.get('preview') === '1' || Boolean(jar?.get(COOKIE_PUESTA)?.value) || Boolean(jar?.get(COOKIE_EQUIPO)?.value);
  const contar = !interno && !esRobot(cab.get('user-agent'));
  return comoVisitante(async (c) => (await c.query<{ d: Datos | null }>('SELECT dk.propuesta_app_accion($1, $2, $3, $4, $5) AS d',
    [token, accion, contar, huellaRed(cab), texto])).rows[0]?.d ?? null).catch(() => null);
}
const ir = (url: string) => new Response(null, { status: 302, headers: { ...CABECERAS, Location: url } });
const pagina = (titulo: string, cuerpo: string, status = 200) => new Response(
  `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${titulo}</title><style>body{margin:0;font:17px/1.6 Georgia,serif;color:#1d1b19;background:#fff}main{max-width:520px;margin:0 auto;padding:56px 22px}h1{font-size:26px;line-height:1.25}a{color:#1d1b19}</style></head><body><main>${cuerpo}</main></body></html>`,
  { status, headers: { ...CABECERAS, 'Content-Type': 'text/html; charset=utf-8' } });
const limpio = (v: FormDataEntryValue | null, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max);
const soloDigitos = (t: string | null) => (t || '').replace(/\D/g, '');

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const a = new URL(req.url).searchParams.get('a') || '';
  if (!['app', 'pagar', 'whatsapp', 'desde'].includes(a)) return ir(`${SITIO}/propuesta/${token}`);
  const d = await registrar(req, token, a === 'desde' ? 'desde_app' : a, null);
  if (!d) return pagina('No encontrado', '<h1>Esta propuesta ya no está disponible.</h1>', 404);
  if (a === 'desde') return ir(`${SITIO}/propuesta/${token}/app#decidir`);
  if (a === 'app' && d.slug) return ir(`https://${d.slug}.dkitchencorporate.es`);
  if (a === 'pagar') return ir(`${SITIO}/pagar/signature-fundador?utm_source=propuesta&utm_medium=directo&utm_campaign=app-muestra`);
  const tel = soloDigitos(d.telefono);
  if (a === 'whatsapp' && tel) {
    const texto = `Hola Alex, soy de ${d.nombre}. He visto la propuesta de la app y me gustaría hablarlo contigo.`;
    return ir(`https://wa.me/${tel.length === 9 ? '34' + tel : tel}?text=${encodeURIComponent(texto)}`);
  }
  return ir(`${SITIO}/propuesta/${token}`);
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (await limiteSuperado(claveDeLimite('propuesta-reunion', ipDeLaPeticion(req)), 5, 3600).catch(() => false)) {
    return pagina('Demasiados envíos', '<h1>Ya hemos recibido tu solicitud.</h1><p>Te contactaré en breve.</p>', 429);
  }
  const f = await req.formData().catch(() => null);
  const nombre = limpio(f?.get('nombre') ?? null, 80);
  const telefono = limpio(f?.get('telefono') ?? null, 30);
  const cuando = limpio(f?.get('cuando') ?? null, 120);
  const nota = limpio(f?.get('nota') ?? null, 500);
  if (!nombre || soloDigitos(telefono).length < 9) {
    return pagina('Faltan datos', '<h1>Faltan tu nombre o tu teléfono.</h1><p><a href="javascript:history.back()">Volver</a></p>', 400);
  }
  const texto = `Quiere la app y prefiere reunirse antes. ${nombre} · ${telefono}${cuando ? ` · cuándo: ${cuando}` : ''}${nota ? ` · ${nota}` : ''}`;
  const d = await registrar(req, token, 'reunion', texto);
  if (!d) return pagina('No encontrado', '<h1>Esta propuesta ya no está disponible.</h1>', 404);
  return pagina('Solicitud recibida', `<h1>Gracias, ${nombre.split(' ')[0]}.</h1><p>He recibido tu solicitud. Te llamo para cerrar el día y la hora de la reunión.</p><p>Alex · CEO de DKitchen</p><p><a href="${SITIO}/propuesta/${token}/app">Volver a la propuesta</a></p>`);
}
