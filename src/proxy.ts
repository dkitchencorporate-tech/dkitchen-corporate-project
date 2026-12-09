import { NextResponse, type NextRequest } from 'next/server';

/**
 * Puertas por sitio (0138, 09/12/2026 · decisión de Alex: las sesiones no se mezclan nunca).
 * · agencia.dkitchencorporate.es → solo Mi Agencia (licenciados): su sesión vive en ese subdominio, aparte de Central y de Admin.
 * · dkitchencorporate.es → web, Admin de los restaurantes y Central. Lo de los licenciados se manda a su subdominio.
 * Las vistas previas (*.vercel.app) no se tocan.
 */
const DOMINIO = 'dkitchencorporate.es';
const HOST_AGENCIA = `agencia.${DOMINIO}`;
const SOLO_AGENCIA = /^\/(socio|entrar)(\/|$)/;
const EN_AGENCIA = /^\/(socio|entrar|academia|acceso-seguro|pago|documentos|api)(\/|$)|^\/panel\/nueva-contrasena(\/|$)/;

export function proxy(req: NextRequest) {
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(':')[0].toLowerCase();
  const { pathname, search } = req.nextUrl;
  if (host === HOST_AGENCIA) {
    if (pathname === '/') return NextResponse.redirect(new URL('/socio/hoy', `https://${HOST_AGENCIA}`));
    if (EN_AGENCIA.test(pathname)) return NextResponse.next();
    return NextResponse.redirect(new URL(pathname + search, `https://${DOMINIO}`));
  }
  if ((host === DOMINIO || host === `www.${DOMINIO}`) && SOLO_AGENCIA.test(pathname)) {
    return NextResponse.redirect(new URL(pathname + search, `https://${HOST_AGENCIA}`));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon[.]ico|.*[.](?:svg|png|jpe?g|gif|webp|avif|ico|txt|xml|webmanifest|json|js|css|map|woff2?|mp4|webm|mp3|pdf)$).*)'],
};
