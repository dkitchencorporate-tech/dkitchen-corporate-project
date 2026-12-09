import React from 'react';
import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import MenuSocio from '@/components/socio/MenuSocio';
import { identidadActual } from '@/lib/sesion';
import { rutaSiBloqueada } from '@/lib/licencia-cobro';

export const metadata = { title: 'Agencia DKitchen · Mi Agencia', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Mi Agencia (0052; nombre desde el 09/12, 0138): la zona privada del licenciado, en su propio subdominio
 * (agencia.dkitchencorporate.es). Nunca es Central, que es solo de DKitchen (regla de acceso de karc0).
 */
export default async function SocioLayout({ children }: { children: React.ReactNode }) {
  const jwt = await exigirSocio();
  const [yo, bloqueo] = await Promise.all([identidadActual().catch(() => null), rutaSiBloqueada(jwt).catch(() => null)]);
  const candado = bloqueo ? <span aria-label="cerrado" className="ml-1 text-[11px]">🔒</span> : null;
  return (
    <div className="min-h-screen bg-crema text-carbon">
      <header className="sticky top-0 z-30 border-b border-linea bg-crema/90 backdrop-blur-xl">
        {/* Móvil: marca y menú en dos filas; el menú se desliza entero sin cortar ninguna sección (09/12). */}
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-3">
            <Link href="/socio/hoy" className="shrink-0 text-[15px] font-bold">Agencia D<span className="text-vino">Kitchen</span> · Mi Agencia</Link>
            <div className="sm:hidden"><MenuSocio cuenta={{ nombre: yo?.nombre || 'Licenciado', email: yo?.email ?? '' }} /></div>
          </div>
          <nav className="-mx-1 flex min-w-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap text-[13px] [scrollbar-width:none] sm:mx-0 sm:gap-1 sm:text-sm">
            <Link href="/socio/hoy" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Hoy</Link>
            <Link href="/socio" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Mis clientes</Link>
            <Link href="/socio/prospeccion" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Prospección{candado}</Link>
            <Link href="/socio/tareas" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Tareas</Link>
            <Link href="/socio/plan" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Plan</Link>
            <Link href="/socio/cobro" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Cobro</Link>
            <Link href="/socio/kit" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Kit de venta{candado}</Link>
            <Link href="/academia" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Academia</Link>
            <Link href="/socio/soporte" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Soporte</Link>
            <Link href="/socio/compromisos" className="shrink-0 rounded-full px-3 py-2 font-medium hover:bg-papel">Compromisos</Link>
            <div className="hidden sm:block"><MenuSocio cuenta={{ nombre: yo?.nombre || 'Licenciado', email: yo?.email ?? '' }} /></div>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 lg:py-10">{children}</main>
    </div>
  );
}
