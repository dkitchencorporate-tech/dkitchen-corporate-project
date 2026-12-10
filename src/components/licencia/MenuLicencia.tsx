'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ENTRADA_COMPLETA } from '@/lib/puertas';
import { CURVA } from '@/components/dk/Movimiento';

/**
 * Menú flotante en píldora de Agencia DKitchen (10/12/2026, Alex). Marca la sección que se está leyendo,
 * se recoge un poco al bajar y, en móvil y tablet, abre un panel con todas las secciones.
 */
const SECCIONES = [
  { id: 'productos', t: 'Qué vendes' },
  { id: 'reparto', t: 'Cuánto ganas' },
  { id: 'formacion', t: 'Formación' },
  { id: 'planes', t: 'Licencias' },
  { id: 'comparativa', t: 'Comparativa' },
  { id: 'preguntas', t: 'Preguntas' },
];

export default function MenuLicencia({ volver = '/emprende' }: { volver?: string }) {
  const enLanding = usePathname() === '/emprende';
  const [compacto, setCompacto] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState<string | null>(null);

  useEffect(() => {
    let cuadro = 0;
    const mirar = () => {
      cuadro = 0;
      setCompacto(window.scrollY > 40);
      if (!enLanding) return;
      const linea = window.innerHeight * 0.35;
      let s: string | null = null;
      for (const { id } of SECCIONES) { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top <= linea) s = id; }
      setActual(s);
    };
    const f = () => { if (!cuadro) cuadro = requestAnimationFrame(mirar); };
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f);
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f); cancelAnimationFrame(cuadro); };
  }, [enLanding]);
  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [abierto]);

  const a = (id: string) => (enLanding ? `#${id}` : `/emprende#${id}`);
  return (
    <header className={`pointer-events-none fixed inset-x-0 top-0 z-[100] px-3 text-white transition-[padding] duration-500 ${compacto ? 'pt-2.5' : 'pt-4 md:pt-6'}`}>
      <div className={`pointer-events-auto relative mx-auto flex items-center justify-between gap-3 rounded-full border border-white/15 bg-noche/80 pl-5 pr-2 shadow-[0_18px_50px_-12px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.08)] backdrop-blur-xl transition-all duration-500 ${compacto ? 'max-w-[1060px] py-1.5' : 'max-w-[1140px] py-2'}`}>
        <Link href={volver} className="shrink-0 whitespace-nowrap font-display text-[17px] font-bold tracking-tight md:text-lg" onClick={() => setAbierto(false)}>
          Agencia D<span className="text-oro">Kitchen</span>
        </Link>
        <nav aria-label="Secciones" className="hidden items-center lg:flex">
          {SECCIONES.map((s) => (
            <a key={s.id} href={a(s.id)} aria-current={actual === s.id ? 'true' : undefined}
              className={`relative whitespace-nowrap rounded-full px-3 py-2 text-[13.5px] transition-colors xl:px-3.5 ${actual === s.id ? 'text-noche' : 'text-white/70 hover:text-white'}`}>
              {actual === s.id && <motion.span layoutId="menu-licencia" className="absolute inset-0 rounded-full bg-oro" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
              <span className="relative">{s.t}</span>
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1.5">
          <a href={ENTRADA_COMPLETA.agencia} className="inline-flex min-h-[44px] items-center rounded-full px-3.5 text-sm font-semibold text-white/80 hover:text-white">Entrar</a>
          <a href={a('planes')} className="hidden min-h-[44px] items-center whitespace-nowrap rounded-full bg-vino px-5 text-sm font-semibold sm:inline-flex">Ver licencias</a>
          <button type="button" onClick={() => setAbierto((v) => !v)} aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={abierto} aria-controls="panel-licencia"
            className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 lg:hidden">
            <span aria-hidden="true" className={`absolute h-0.5 w-[18px] rounded-full bg-white transition-transform duration-300 ${abierto ? 'rotate-45' : '-translate-y-[4px]'}`} />
            <span aria-hidden="true" className={`absolute h-0.5 w-[18px] rounded-full bg-white transition-transform duration-300 ${abierto ? '-rotate-45' : 'translate-y-[4px]'}`} />
          </button>
        </div>
        <AnimatePresence>
          {abierto && (
            <motion.div id="panel-licencia" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.25, ease: CURVA }}
              className="absolute inset-x-0 top-[calc(100%+8px)] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-[28px] border border-white/15 bg-noche p-3 shadow-[0_30px_80px_rgba(0,0,0,.6)] lg:hidden">
              {SECCIONES.map((s) => (
                <a key={s.id} href={a(s.id)} onClick={() => setAbierto(false)} className={`flex min-h-[50px] items-center justify-between rounded-2xl px-4 text-[16px] font-semibold ${actual === s.id ? 'bg-white/10 text-oro' : 'text-white/85'}`}>{s.t}<span aria-hidden="true" className="text-white/30">→</span></a>
              ))}
              <a href={a('planes')} onClick={() => setAbierto(false)} className="mt-2 flex min-h-[52px] items-center justify-center rounded-full bg-vino text-[15px] font-semibold">Ver las dos licencias</a>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
