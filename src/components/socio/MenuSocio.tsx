'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { Icono } from '@/components/panel/Iconos';

/**
 * Menú de Mi Agencia (10/12/2026, orden de Alex: «como Central o Admin, la zona de control de un SaaS»).
 * Ordenador: lateral fijo que se pliega con la hamburguesa (se recuerda en una cookie, sin saltos al cargar).
 * Móvil y tablet: barra con hamburguesa y cajón. Al pie, siempre: cuenta, condiciones y cerrar sesión.
 */
export type DatosMenu = {
  cuenta: { nombre: string; email: string };
  licencia: string | null;
  cerrado: boolean;
  marcha: { hechos: number; total: number } | null;
  avisos: Record<string, number>;
  web: string;
  plegado: boolean;
};
type Item = { nombre: string; href: string; icono: string; candado?: boolean };
const GRUPOS: { titulo: string | null; items: Item[] }[] = [
  { titulo: null, items: [{ nombre: 'Panel', href: '/socio/hoy', icono: 'panel' }] },
  { titulo: 'Vender', items: [
    { nombre: 'Prospección', href: '/socio/prospeccion', icono: 'diana', candado: true },
    { nombre: 'Tareas', href: '/socio/tareas', icono: 'tareas' },
    { nombre: 'Plan semanal', href: '/socio/plan', icono: 'calendario' },
    { nombre: 'Kit de venta', href: '/socio/kit', icono: 'maletin', candado: true }] },
  { titulo: 'Mi negocio', items: [
    { nombre: 'Mis clientes', href: '/socio', icono: 'clientes' },
    { nombre: 'Cobro', href: '/socio/cobro', icono: 'cobro' }] },
  { titulo: 'Aprender y ayuda', items: [
    { nombre: 'Academia', href: '/academia', icono: 'academia' },
    { nombre: 'Soporte', href: '/socio/soporte', icono: 'ayuda' },
    { nombre: 'Buzón', href: '/socio/buzon', icono: 'buzon' }] },
];
const activoEn = (ruta: string, href: string) => (href === '/socio' ? ruta === '/socio' : ruta === href || ruta.startsWith(href + '/'));
const inicial = (c: DatosMenu['cuenta']) => (c.nombre || c.email || 'A').trim().slice(0, 1).toUpperCase();

/** Cierra la sesión de Mi Agencia y la de una puesta a punto que hubiera quedado abierta. */
export function CerrarSesion({ className, soloIcono }: { className?: string; soloIcono?: boolean }) {
  const [saliendo, setSaliendo] = useState(false);
  const salir = async () => {
    setSaliendo(true);
    await fetch('/socio/salir?cerrar=1', { method: 'GET', credentials: 'same-origin' }).catch(() => {});
    await authClient.signOut().catch(() => {});
    window.location.href = '/entrar';
  };
  return (
    <button type="button" onClick={salir} disabled={saliendo} title="Cerrar sesión" aria-label="Cerrar sesión" className={`${className ?? ''} disabled:opacity-50`}>
      <Icono n="salir" className="h-5 w-5 shrink-0" />{!soloIcono && (saliendo ? 'Cerrando sesión…' : 'Cerrar sesión')}
    </button>
  );
}

function Marca({ plegado }: { plegado?: boolean }) {
  return (
    <Link href="/socio/hoy" className="flex min-w-0 items-center gap-3" title="Agencia DKitchen · Mi Agencia">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.07] font-display text-lg font-semibold text-oro ring-1 ring-oro/30">D</span>
      {!plegado && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-[15px] font-semibold text-white">Agencia D<span className="text-oro">Kitchen</span></span>
          <span className="block text-xs text-white/55">Mi Agencia</span>
        </span>
      )}
    </Link>
  );
}

function Contenido({ d, plegado, alElegir }: { d: DatosMenu; plegado: boolean; alElegir?: () => void }) {
  const ruta = usePathname();
  const fila = (a: boolean) => `relative flex min-h-[42px] items-center lg:min-h-[38px] lg:[@media(max-height:700px)]:min-h-[34px] rounded-2xl text-sm font-medium transition-colors ${plegado ? 'justify-center px-0' : 'gap-3 px-3'} ${a ? 'bg-white/[0.09] text-white ring-1 ring-oro/30' : 'text-white/65 hover:bg-white/[0.05] hover:text-white'}`;
  const enCuenta = activoEn(ruta, '/socio/cuenta');
  return (
    <>
      <nav aria-label="Mi Agencia" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-px [mask-image:linear-gradient(to_bottom,black_calc(100%-18px),transparent)] [scrollbar-color:rgba(255,255,255,.18)_transparent] [scrollbar-width:thin]">
        {GRUPOS.map((g, i) => (
          <div key={i} className={i ? (plegado ? 'mt-2 border-t border-white/10 pt-2' : 'mt-4 lg:mt-2.5') : ''}>
            {g.titulo && !plegado && <p className="mb-0.5 px-3 text-xs font-medium text-white/45">{g.titulo}</p>}
            <ul className="grid gap-0.5">
              {g.items.map((it) => {
                const a = activoEn(ruta, it.href);
                const n = d.avisos[it.href] ?? 0;
                return (
                  <li key={it.href}>
                    <Link href={it.href} onClick={alElegir} aria-current={a ? 'page' : undefined} title={plegado ? it.nombre : undefined} aria-label={plegado ? it.nombre : undefined} className={fila(a)}>
                      <span className={a ? 'text-oro' : ''}><Icono n={it.icono} /></span>
                      {!plegado && <span className="min-w-0 flex-1 truncate">{it.nombre}</span>}
                      {!plegado && d.cerrado && it.candado && <><Icono n="candado" className="h-4 w-4 shrink-0 text-white/40" /><span className="sr-only">se abre al terminar tu puesta en marcha</span></>}
                      {n > 0 && <span className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-oro px-1.5 text-[11px] font-bold tabular-nums text-noche ${plegado ? 'absolute right-1 top-1' : ''}`}>{n > 99 ? '99+' : n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {d.marcha && !plegado && (
        <Link href="/socio/hoy#puesta-en-marcha" onClick={alElegir} className="mx-3 mb-2.5 block rounded-2xl bg-oro/[0.12] px-3.5 py-3 lg:[@media(max-height:740px)]:hidden ring-1 ring-oro/30 transition-colors hover:bg-oro/[0.18]">
          <span className="flex items-baseline justify-between text-sm font-semibold text-white">Puesta en marcha<span className="text-xs font-medium tabular-nums text-oro">{d.marcha.hechos} de {d.marcha.total}</span></span>
          <span className="mt-2 flex gap-1" aria-hidden>{Array.from({ length: d.marcha.total }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < (d.marcha?.hechos ?? 0) ? 'bg-oro' : 'bg-white/15'}`} />)}</span>
        </Link>
      )}

      <div className="border-t border-white/10 px-3 pt-2" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
        <Link href="/socio/cuenta" onClick={alElegir} aria-current={enCuenta ? 'page' : undefined} title={plegado ? `Mi cuenta (${d.cuenta.email})` : undefined} aria-label={plegado ? 'Mi cuenta' : undefined} className={`${fila(enCuenta)} py-1.5`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-oro font-display text-sm font-semibold text-noche">{inicial(d.cuenta)}</span>
          {!plegado && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-semibold text-white">{d.cuenta.nombre}</span>
              <span className="block truncate text-xs text-white/55">Mi cuenta{d.licencia ? ` · ${d.licencia}` : ''}</span>
            </span>
          )}
        </Link>
        <CerrarSesion soloIcono={plegado} className={`${fila(false)} mt-0.5 w-full`} />
        {!plegado && (
          <p className="mt-0.5 flex flex-wrap gap-x-3 px-3 text-xs text-white/50">
            <a href={`${d.web}/terms`} target="_blank" rel="noopener" className="inline-flex min-h-[30px] items-center hover:text-white">Términos y condiciones</a>
            <a href={`${d.web}/privacy`} target="_blank" rel="noopener" className="inline-flex min-h-[30px] items-center hover:text-white">Privacidad</a>
          </p>
        )}
      </div>
    </>
  );
}

export default function MenuSocio({ datos }: { datos: DatosMenu }) {
  const [plegado, setPlegado] = useState(datos.plegado);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener('keydown', tecla); };
  }, [abierto]);
  const plegar = () => {
    document.cookie = `dk_menu_agencia=${plegado ? '0' : '1'}; path=/; max-age=31536000; samesite=lax; secure`;
    setPlegado(!plegado);
  };
  const total = Object.values(datos.avisos).reduce((s, n) => s + n, 0);

  return (
    <>
      {/* Ordenador */}
      <aside className={`sticky top-0 z-30 hidden h-[100dvh] shrink-0 flex-col bg-noche text-white transition-[width] duration-300 lg:flex ${plegado ? 'w-[84px]' : 'w-[268px]'}`}>
        <div className={`flex items-center py-4 ${plegado ? 'flex-col gap-2 px-3' : 'justify-between gap-2 pl-5 pr-3'} lg:py-3`}>
          <Marca plegado={plegado} />
          <button type="button" onClick={plegar} aria-expanded={!plegado} aria-label={plegado ? 'Desplegar el menú' : 'Plegar el menú'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white"><Icono n="menu" /></button>
        </div>
        <Contenido d={datos} plegado={plegado} />
      </aside>

      {/* Móvil y tablet */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 bg-noche pl-1.5 pr-2 text-white lg:hidden">
        <div className="flex min-w-0 items-center gap-1">
          <button type="button" onClick={() => setAbierto(true)} aria-haspopup="dialog" aria-expanded={abierto} aria-label="Abrir el menú" className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
            <Icono n="menu" className="h-6 w-6" />
            {total > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-oro ring-2 ring-noche" />}
          </button>
          <Link href="/socio/hoy" className="truncate font-display text-base font-semibold">Agencia D<span className="text-oro">Kitchen</span></Link>
        </div>
        <Link href="/socio/cuenta" aria-label="Mi cuenta" className="flex h-11 w-11 shrink-0 items-center justify-center"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-oro font-display text-sm font-semibold text-noche">{inicial(datos.cuenta)}</span></Link>
      </header>
      {abierto && createPortal(
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de Mi Agencia">
          <button type="button" aria-label="Cerrar el menú" onClick={() => setAbierto(false)} className="dk-velo absolute inset-0 bg-black/60" />
          <div className="dk-cajon absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col bg-noche text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 py-3.5 pl-5 pr-3">
              <Marca />
              <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar el menú" className="flex h-11 w-11 items-center justify-center rounded-2xl text-white/65 hover:text-white"><Icono n="cerrar" /></button>
            </div>
            <Contenido d={datos} plegado={false} alElegir={() => setAbierto(false)} />
          </div>
        </div>, document.body,
      )}
    </>
  );
}
