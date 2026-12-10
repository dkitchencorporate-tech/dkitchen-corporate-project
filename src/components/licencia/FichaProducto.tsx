'use client';

import { createContext, useContext, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CURVA, FondoVivo } from '@/components/dk/Movimiento';
import { CUOTA_MARCA_MENSUAL, LICENCIA, miles } from '@/lib/pricing-config';
import { Mensualidad, type DatosMensualidad } from './Mensualidad';

/**
 * Piezas de las fichas de «Lo que vendes» en la web de la licencia (10/12/2026, Alex). El reparto sale siempre de
 * pricing-config según la licencia elegida en el selector, que es el mismo en toda la sección.
 */
export type Plan = 'vitalicia' | 'pro';
export type Cat = keyof typeof LICENCIA.reparto.vitalicia;

export const eur = (n: number) => {
  const c = Math.round(n * 100) / 100;
  return Number.isInteger(c) ? `${miles(c)} €` : `${miles(Math.trunc(c))},${c.toFixed(2).split('.')[1]} €`;
};
export const PlanCtx = createContext<{ plan: Plan; setPlan: (p: Plan) => void }>({ plan: 'vitalicia', setPlan: () => {} });
export const usePlan = () => useContext(PlanCtx).plan;
const useParte = (cat: Cat) => {
  const { plan } = useContext(PlanCtx);
  const pct = LICENCIA.reparto[plan][cat];
  return { pct, de: (n: number) => (n * pct) / 100 };
};

export function Selector({ fondo = 'bg-papel' }: { fondo?: string }) {
  const { plan, setPlan } = useContext(PlanCtx);
  return (
    <div role="group" aria-label="Con qué licencia calculamos tu parte" className={`inline-grid grid-cols-2 rounded-full p-1 ${fondo}`}>
      {([['vitalicia', 'Vitalicia'], ['pro', 'Mensual Pro']] as const).map(([id, t]) => (
        <button key={id} type="button" aria-pressed={plan === id} onClick={() => setPlan(id)}
          className={`min-h-[44px] whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors sm:px-5 ${plan === id ? 'bg-tinta text-white' : 'text-pizarra hover:text-tinta'}`}>{t}</button>
      ))}
    </div>
  );
}

export interface Precio { t: string; d?: string; n: number; u?: string; antes?: string; desde?: boolean }

/** Una línea de precio: qué paga el local y, debajo, lo que te quedas tú. */
function Linea({ p, cat, oferta = false }: { p: Precio; cat: Cat; oferta?: boolean }) {
  const { pct, de } = useParte(cat);
  const u = p.u ?? '';
  return (
    <li className="grid items-center gap-x-5 gap-y-1.5 py-4 sm:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <p className="font-semibold leading-snug">{p.t}</p>
        {p.d && <p className={`mt-0.5 text-sm leading-snug ${oferta ? 'text-white/65' : 'text-niebla'}`}>{p.d}</p>}
      </div>
      <div className="flex items-baseline justify-between gap-2 sm:block sm:text-right">
        <p className={`whitespace-nowrap text-[13px] tabular-nums min-[390px]:text-sm ${oferta ? 'text-white/65' : 'text-pizarra'}`}>Cobras {p.desde && 'desde '}{p.antes && <><s className="opacity-70"><span className="sr-only">antes </span>{p.antes}</s>{' '}</>}<strong className={`whitespace-nowrap ${oferta ? 'text-white' : 'text-tinta'}`}>{eur(p.n)}{u}</strong></p>
        <motion.p key={pct} initial={{ opacity: 0.3, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: CURVA }}
          className={`font-display whitespace-nowrap text-lg font-semibold leading-tight tabular-nums min-[390px]:text-2xl sm:mt-0.5 sm:text-[28px] ${oferta ? 'text-oro' : 'text-vino'}`}><span className="sr-only">Te quedas </span>{eur(de(p.n))}<span className="text-xs font-medium sm:text-sm">{u}</span></motion.p>
      </div>
    </li>
  );
}

export function Tabla({ titulo, cat, filas }: { titulo: string; cat: Cat; filas: Precio[] }) {
  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-tinta pb-2"><h4 className="text-[15px] font-semibold">{titulo}</h4><span aria-hidden="true" className="whitespace-nowrap text-sm font-semibold text-vino">Te quedas</span></div>
      <ul className="divide-y divide-linea">{filas.map((f) => <Linea key={f.t} p={f} cat={cat} />)}</ul>
    </div>
  );
}

export function Oferta({ titulo, texto, cat, filas, pie }: { titulo: string; texto: string; cat: Cat; filas: Precio[]; pie?: string }) {
  return (
    <div className="mt-8 rounded-[24px] bg-noche p-4 text-white min-[390px]:p-5 sm:p-6">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><span className="rounded-full bg-oro px-3 py-1 text-xs font-bold text-tinta">Oferta</span><span className="text-lg font-semibold">{titulo}</span></p>
      <p className="mt-2 text-[15px] leading-relaxed text-white/70">{texto}</p>
      <ul className="mt-2 divide-y divide-white/10">{filas.map((f) => <Linea key={f.t} p={f} cat={cat} oferta />)}</ul>
      {pie && <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-white/70">{pie}</p>}
    </div>
  );
}

/** Cuenta cerrada de un cliente: sin previsiones, solo lo que suman sus tarifas. */
export function Cuenta({ titulo, cuenta, total, cat }: { titulo: string; cuenta: string; total: number; cat: Cat }) {
  const { pct, de } = useParte(cat);
  return (
    <div className="mt-8 rounded-[24px] border border-vino/25 bg-crema p-5 sm:p-6">
      <p className="text-sm text-pizarra">{titulo}</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3"><p className="font-display text-4xl font-semibold text-vino tabular-nums">{eur(de(total))}</p><p className="text-sm text-niebla">para ti, de {eur(total)}</p></div>
      <div aria-hidden="true" className="mt-4 flex h-2.5 gap-[2px] overflow-hidden rounded-full"><span className="rounded-l-full bg-vino transition-[width] duration-500" style={{ width: `${pct}%` }} /><span className="flex-1 rounded-r-full bg-linea-fuerte" /></div>
      <p className="mt-2 flex justify-between text-xs text-pizarra"><span>Tú, {pct} %</span><span>DKitchen, {100 - pct} %</span></p>
      <p className="mt-3 text-sm leading-relaxed text-niebla">{cuenta}</p>
    </div>
  );
}

/** Cuota de las marcas: cruza cuántas marcas tiene el local con lo que vende cada una. */
export function MatrizMarcas() {
  const { de } = useParte('marcas');
  const col = { bajo: 'Hasta 5.000 €', medio: 'De 5.000 a 10.000 €', alto: 'Más de 10.000 €' } as const;
  return (
    <div className="mt-8">
      <div className="border-b-2 border-tinta pb-2"><h4 className="text-[15px] font-semibold">Cuota mensual por cada marca activa</h4><p className="mt-0.5 text-sm text-niebla">Depende de cuántas marcas tenga el local y de lo que venda cada una al mes. Arriba, lo que cobras; en grande, lo que te quedas.</p></div>
      <table className="w-full table-fixed text-left">
        <thead><tr className="align-bottom text-xs text-pizarra"><th scope="col" className="w-[21%] py-3 pr-2 font-medium">Marcas</th>{Object.values(col).map((t) => <th key={t} scope="col" className="py-3 pl-2 text-right font-medium leading-snug">{t}</th>)}</tr></thead>
        <tbody>{Object.entries(CUOTA_MARCA_MENSUAL.tabla).map(([k, v]) => (
          <tr key={k} className="border-t border-linea"><th scope="row" className="py-3.5 pr-2 text-[15px] font-semibold">{k === '6+' ? '6 o más' : k.replace('-', ' a ')}</th>
            {(Object.keys(col) as (keyof typeof col)[]).map((c) => <td key={c} className="py-3.5 pl-2 text-right tabular-nums"><span className="block text-xs text-pizarra sm:text-sm">{eur(v[c])}</span><span className="font-display block whitespace-nowrap text-lg font-semibold text-vino sm:text-xl">{eur(de(v[c]))}</span></td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

interface FichaProps { id: string; n: number; nombre: string; gancho: string; que: string; cat: Cat; para: string[]; senal: string; no?: string; pasos: [string, string][]; visual: React.ReactNode; /** En ordenador va bajo «Cómo se vende»; en el móvil, al final de los precios. */ lado?: React.ReactNode; mes: DatosMensualidad; /** Nombre de la tercera pestaña del móvil. */ mesTab?: string; children: React.ReactNode }

export function Ficha({ id, n, nombre, gancho, que, cat, para, senal, no, pasos, visual, lado, mes, mesTab = 'Mensualidad', children }: FichaProps) {
  const { pct } = useParte(cat);
  // En el móvil y la tablet, tres pestañas; en ordenador se ve todo a la vez
  const [vista, setVista] = useState<'venta' | 'precios' | 'mes'>('venta');
  const barra = useRef<HTMLDivElement>(null);
  const ir = (v: 'precios' | 'mes') => { setVista(v); barra.current?.scrollIntoView({ block: 'start' }); };
  const seguir = 'mt-8 min-h-[52px] rounded-full bg-vino px-6 text-[15px] font-semibold text-white lg:hidden';
  return (
    <article id={id} aria-labelledby={`${id}-t`} className="scroll-mt-24 rounded-[30px] border border-linea bg-white shadow-[0_30px_80px_-50px_rgba(10,8,12,.45)] md:rounded-[40px]">
      <div className="relative overflow-hidden rounded-t-[29px] bg-noche text-white md:rounded-t-[39px]">
        <FondoVivo />
        <div className="relative grid items-center gap-9 p-6 pt-8 sm:p-9 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:p-14">
          <div>
            <p className="flex items-center gap-4"><span aria-hidden="true" className="acento-serif text-6xl leading-none">{n}</span><span className="text-[17px] font-semibold text-white/85">{nombre}</span></p>
            <h3 id={`${id}-t`} className="font-display mt-5 text-[32px] font-semibold leading-[1.05] sm:text-5xl"><span className="sr-only">{nombre}: </span>{gancho}</h3>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/70">{que}</p>
            <p className="mt-6 inline-flex items-baseline gap-2.5 rounded-2xl border border-oro/40 bg-oro/10 px-4 py-3"><span className="font-display text-3xl font-semibold text-oro tabular-nums">{pct} %</span><span className="text-sm text-white/75">de lo que cobras es tuyo</span></p>
          </div>
          <div className="min-w-0">{visual}</div>
        </div>
      </div>
      <div ref={barra} role="group" aria-label={`Qué ver de ${nombre}`} className="grid scroll-mt-24 grid-cols-[1.25fr_.8fr_1.05fr] border-b border-linea lg:hidden">
        {([['venta', 'A quién y cómo'], ['precios', 'Precios'], ['mes', mesTab]] as const).map(([k, t]) => (
          <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)} className={`min-h-[56px] border-b-[3px] px-1 text-sm sm:text-[15px] font-semibold transition-colors ${vista === k ? 'border-vino text-vino' : 'border-transparent text-pizarra'}`}>{t}</button>
        ))}
      </div>
      <div className={`grid p-5 sm:p-9 ${vista === 'mes' ? 'hidden lg:grid' : ''} lg:grid-cols-[1fr_1.15fr] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:p-14`}>
        <div className={vista === 'venta' ? '' : 'hidden lg:block'}>
          <h4 className="font-display text-2xl font-semibold">A quién se lo vendes</h4>
          <ul className="mt-4 flex flex-wrap gap-2">{para.map((x) => <li key={x} className="rounded-full border border-linea-fuerte px-3.5 py-1.5 text-sm font-medium">{x}</li>)}</ul>
          <p className="mt-5 text-[15px] leading-relaxed text-grafito"><strong className="text-tinta">La señal:</strong> {senal}</p>
          {no && <p className="mt-3 text-[15px] leading-relaxed text-niebla"><strong className="text-grafito">No encaja:</strong> {no}</p>}
          <h4 className="font-display mt-9 text-2xl font-semibold">Cómo se vende</h4>
          <ol className="relative mt-5 space-y-5 before:absolute before:bottom-8 before:left-[17px] before:top-4 before:w-px before:bg-linea-fuerte">
            {pasos.map(([t, d], i) => (
              <li key={t} className="relative grid grid-cols-[36px_1fr] gap-4"><span className="relative z-10 grid h-9 w-9 place-items-center rounded-full bg-vino text-sm font-bold text-white">{i + 1}</span><div className="pt-1"><p className="font-semibold leading-snug">{t}</p><p className="mt-1 text-[15px] leading-relaxed text-niebla">{d}</p></div></li>
            ))}
          </ol>
        </div>
        <div className={`min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${vista === 'precios' ? '' : 'hidden lg:block'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-display text-2xl font-semibold">Precios y tu parte</h4><Selector /></div>
          {children}
        </div>
        {lado && <div className={`min-w-0 lg:col-start-1 lg:row-start-2 ${vista === 'precios' ? '' : 'hidden lg:block'}`}>{lado}</div>}
        {vista === 'venta' && <button type="button" onClick={() => ir('precios')} className={seguir}>Ver precios y tu parte</button>}
        {vista === 'precios' && <button type="button" onClick={() => ir('mes')} className={seguir}>{mesTab === 'Mensualidad' ? 'Qué incluye la mensualidad' : 'Cómo se paga y qué incluye'}</button>}
      </div>
      <div className={`rounded-b-[29px] bg-crema p-5 sm:p-9 md:rounded-b-[39px] lg:block lg:border-t lg:border-linea lg:p-14 ${vista === 'mes' ? '' : 'hidden'}`}><Mensualidad cat={cat} datos={mes} /></div>
    </article>
  );
}

/** Los cinco productos de un vistazo; cada fila baja a su ficha. */
export function Indice({ items }: { items: { id: string; n: string; cat: Cat; gancho: string; cobras: string; base: number; u?: string }[] }) {
  const { plan } = useContext(PlanCtx);
  return (
    <div className="mt-12 rounded-[30px] border border-linea bg-crema p-5 sm:p-8 md:rounded-[40px] md:p-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h3 className="font-display text-2xl font-semibold md:text-3xl">Lo que vendes y lo que te quedas</h3><p className="mt-1 text-niebla">Elige licencia y verás tu parte de cada precio. Importes sin IVA.</p></div>
        <Selector fondo="bg-white" />
      </div>
      <ol className="mt-6 divide-y divide-linea-fuerte border-t border-linea-fuerte">
        {items.map((x, i) => (
          <li key={x.id}>
            <a href={`#${x.id}`} className="group grid grid-cols-[26px_1fr_auto] items-center gap-x-3 py-4 md:grid-cols-[44px_1.1fr_1.2fr_150px] md:gap-x-5">
              <span aria-hidden="true" className="acento-serif text-3xl leading-none">{i + 1}</span>
              <span className="min-w-0"><span className="block font-semibold leading-snug underline-offset-4 group-hover:underline md:text-lg">{x.n}</span><span className="block text-sm text-niebla">{x.cobras}</span></span>
              <span className="hidden text-[15px] text-grafito md:block">{x.gancho}</span>
              <span className="text-right"><span className="block text-xs text-pizarra">Te quedas</span><span className="font-display block whitespace-nowrap text-xl font-semibold text-vino tabular-nums md:text-2xl">{eur((x.base * LICENCIA.reparto[plan][x.cat]) / 100)}<span className="text-sm">{x.u}</span></span></span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
