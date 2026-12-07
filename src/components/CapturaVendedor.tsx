'use client';

import { useEffect } from 'react';
import { CODIGO_VENDEDOR, COOKIE_VENDEDOR, DIAS_VENDEDOR } from '@/lib/socio-codigo';

/** Código del enlace o QR del socio (?v=CODIGO) en esta página, si es válido. */
export function codigoDeLaUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const v = (new URLSearchParams(window.location.search).get('v') ?? '').trim().toUpperCase();
  return CODIGO_VENDEDOR.test(v) ? v : null;
}

/** Código guardado de una visita anterior (cookie de 60 días) o de esta visita (sesión del navegador). */
export function codigoGuardado(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_VENDEDOR}=([A-Z0-9]{3,12})`));
  if (m) return m[1];
  try { const s = sessionStorage.getItem(SESION_VENDEDOR) ?? ''; return CODIGO_VENDEDOR.test(s) ? s : null; } catch { return null; }
}

const SESION_VENDEDOR = 'dk_v_sesion';
let fetchConVendedor = false;

/**
 * Web dual (07/12/2026, orden de Alex): con el enlace de un licenciado la web es un escaparate
 * limpio. Marca <html data-vendedor> (el CSS oculta lo que lleva la clase .solo-dk: /emprende y
 * todo lo de licencias) y añade la cabecera x-dk-vendedor a las llamadas a /api/ para que
 * formularios, demos y pagos queden a su nombre. La sesión del navegador es funcional (dura
 * lo que la pestaña); la cookie de 60 días sigue necesitando el consentimiento.
 */
function modoVendedor(v: string) {
  try { sessionStorage.setItem(SESION_VENDEDOR, v); } catch { /* sin almacenamiento */ }
  document.documentElement.dataset.vendedor = v;
  if (window.location.pathname.startsWith('/emprende') || window.location.pathname.startsWith('/pagar/licencia')) window.location.replace('/');
  if (fetchConVendedor) return;
  fetchConVendedor = true;
  const original = window.fetch.bind(window);
  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const propia = url.startsWith('/api/') || url.startsWith(`${window.location.origin}/api/`);
    if (!propia) return original(entrada, init);
    const cabeceras = new Headers(init?.headers ?? (entrada instanceof Request ? entrada.headers : undefined));
    const actual = document.documentElement.dataset.vendedor;
    if (actual && !cabeceras.has('x-dk-vendedor')) cabeceras.set('x-dk-vendedor', actual);
    return original(entrada, { ...init, headers: cabeceras });
  };
}

/**
 * Socio en el sistema (0052): el enlace o QR del socio lleva ?v=CODIGO. Se
 * guarda 60 días para atribuirle el alta aunque el cliente pague otro día,
 * pero solo si el visitante ha aceptado las cookies de medición. Sin
 * consentimiento, el código viaja igual en esta visita: el formulario de alta
 * lo rellena desde la URL y también se puede escribir a mano.
 */
export default function CapturaVendedor() {
  useEffect(() => {
    const activo = codigoDeLaUrl() ?? codigoGuardado();
    if (activo) modoVendedor(activo);
    const guardar = () => {
      const v = codigoDeLaUrl();
      let consentido = false;
      try { consentido = localStorage.getItem('dkitchen_cookie_consent') === 'all'; } catch { /* sin almacenamiento */ }
      if (!v || !consentido) return;
      document.cookie = `${COOKIE_VENDEDOR}=${v}; Max-Age=${DIAS_VENDEDOR * 86400}; Path=/; SameSite=Lax; Secure`;
    };
    guardar();
    window.addEventListener('dk-consentimiento', guardar);
    return () => window.removeEventListener('dk-consentimiento', guardar);
  }, []);
  return null;
}
