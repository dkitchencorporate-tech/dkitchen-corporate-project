'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icono } from '@/components/panel/Iconos';
import type { PasoMarcha } from '@/lib/puesta-en-marcha';

function Detalle({ p, n, actual, conTitulo = false }: { p: PasoMarcha; n: number; actual: boolean; conTitulo?: boolean }) {
  return (
    <div className="dk-paso">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-pizarra">
        {conTitulo && <span className="font-display text-lg font-semibold text-vino">Paso {n}</span>}
        {p.ok ? <span className="font-medium text-exito">Hecho</span> : <span>{p.tiempo}</span>}
        {actual && !p.ok && <span className="rounded-full bg-oro/25 px-2.5 py-0.5 text-xs font-semibold text-tinta">Te toca este</span>}
      </p>
      {conTitulo && <h3 className="font-display mt-1 text-2xl font-semibold">{p.titulo}</h3>}
      <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-pizarra">{p.porque}</p>
      <ul className="mt-5 grid max-w-xl gap-3.5">
        {p.tareas.map((t) => (
          <li key={t.texto} className="flex items-start gap-3">
            <span className={`mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${t.ok ? 'bg-exito text-white' : 'ring-2 ring-inset ring-acero/60'}`}>{t.ok && <Icono n="check" className="h-4 w-4" />}</span>
            <span className="min-w-0 flex-1 text-[15px]">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{t.texto}<span className="sr-only">{t.ok ? ' (hecho)' : ' (pendiente)'}</span></span>
                {t.avance && <span className="text-sm tabular-nums text-pizarra">{t.avance.hecho} de {t.avance.de}</span>}
              </span>
              {t.avance && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-papel" aria-hidden><span className={`block h-full rounded-full ${t.ok ? 'bg-exito' : 'bg-vino'}`} style={{ width: `${Math.min(100, (t.avance.hecho / t.avance.de) * 100)}%` }} /></span>}
              {t.detalle && <span className="mt-0.5 block text-sm text-pizarra">{t.detalle}</span>}
            </span>
          </li>
        ))}
      </ul>
      {!p.ok && (p.antes ?? p.ten) && <p className="mt-5 max-w-xl rounded-2xl bg-crema px-4 py-3 text-sm ring-1 ring-linea">{p.antes ?? p.ten}</p>}
      {p.boton && <Link href={p.boton.href} className={`mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-7 text-[15px] font-semibold sm:w-auto ${p.antes ? 'ring-1 ring-linea-fuerte hover:bg-papel' : 'bg-vino text-white'}`}>{p.boton.texto} →</Link>}
    </div>
  );
}

/** Lista de pasos + el paso elegido. En móvil y tablet el detalle se abre debajo de su paso; en ordenador, al lado. */
export default function PasosMarcha({ pasos, actual }: { pasos: PasoMarcha[]; actual: number }) {
  const [sel, setSel] = useState(actual);
  return (
    <div className="border-t border-linea xl:grid xl:grid-cols-[320px_1fr]">
      <ol className="xl:border-r xl:border-linea xl:bg-crema/50 xl:p-3">
        {pasos.map((p, i) => {
          const a = sel === i;
          return (
            <li key={p.id} className="border-b border-linea last:border-b-0 xl:border-b-0">
              <button type="button" onClick={() => setSel(i)} aria-expanded={a} aria-current={i === actual ? 'step' : undefined}
                className={`flex min-h-[64px] w-full items-center gap-3.5 px-5 py-3 text-left transition-colors sm:px-7 xl:rounded-2xl xl:px-3.5 ${a ? 'xl:bg-white xl:shadow-[0_10px_30px_-18px_rgba(62,5,21,.5)] xl:ring-1 xl:ring-linea' : 'hover:bg-crema xl:hover:bg-white/70'}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-[15px] font-semibold ${p.ok ? 'bg-exito text-white' : i === actual ? 'bg-vino text-white' : 'bg-white text-pizarra ring-1 ring-linea-fuerte'}`}>{p.ok ? <Icono n="check" className="h-5 w-5" /> : i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-semibold ${p.ok && !a ? 'text-pizarra' : ''}`}>{p.titulo}</span>
                  <span className="block text-sm text-pizarra">{p.ok ? 'Hecho' : p.corto}</span>
                </span>
              </button>
              {a && <div className="px-5 pb-6 pt-1 sm:pl-[78px] sm:pr-7 xl:hidden"><Detalle p={p} n={i + 1} actual={i === actual} /></div>}
            </li>
          );
        })}
      </ol>
      <div className="hidden p-8 xl:block"><Detalle key={sel} p={pasos[sel]} n={sel + 1} actual={sel === actual} conTitulo /></div>
    </div>
  );
}
