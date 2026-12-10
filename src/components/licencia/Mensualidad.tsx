'use client';

import { LICENCIA } from '@/lib/pricing-config';
import { eur, usePlan, type Cat } from './FichaProducto';

/**
 * «La mensualidad, explicada» (10/12/2026, Alex: que no quede nada abierto): por qué se paga, qué pone cada parte
 * a cambio de su porcentaje, cuándo se cobra y qué pasa con los meses incluidos. Lo que se afirma aquí sale de los
 * contratos (src/lib/contratos.ts: Signature cl. 2-6 y 11, Carta QR cl. 2-5, licencia cl. 4 y 5).
 */
export interface Momento { cuando: string; t: string; d: string; n?: number; u?: string; desde?: boolean }
export interface DatosMensualidad {
  titulo: string;
  porque: string;
  /** Un cobro concreto, partido en euros. */
  ejemplo: { t: string; n: number };
  momentos: Momento[];
  /** Qué pone cada parte; si el título de DKitchen cambia (Auditoría), va en dkTitulo. */
  dk: [string, string][];
  dkTitulo?: string;
  tu: [string, string][];
  destacado?: { titulo: string; columnas: [string, string][] };
  notas: [string, string][];
}

function Lista({ titulo, pct, items, mio = false }: { titulo: string; pct: number; items: [string, string][]; mio?: boolean }) {
  return (
    <div className={`rounded-[24px] p-5 sm:p-7 ${mio ? 'border-2 border-vino bg-white' : 'border border-linea-fuerte bg-white'}`}>
      <div className="flex items-baseline justify-between gap-3 border-b border-linea pb-3"><p className="text-lg font-semibold">{titulo}</p><p className={`font-display whitespace-nowrap text-2xl font-semibold tabular-nums ${mio ? 'text-vino' : 'text-grafito'}`}>{pct} %</p></div>
      <dl className="mt-4 space-y-4">{items.map(([t, d]) => <div key={t}><dt className="font-semibold leading-snug">{t}</dt><dd className="mt-0.5 text-[15px] leading-relaxed text-niebla">{d}</dd></div>)}</dl>
    </div>
  );
}

export function Mensualidad({ cat, datos }: { cat: Cat; datos: DatosMensualidad }) {
  const pct = LICENCIA.reparto[usePlan()][cat];
  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
        <div>
          <h4 className="font-display text-[28px] font-semibold leading-tight sm:text-4xl">{datos.titulo}</h4>
          <p className="mt-4 text-[17px] leading-relaxed text-grafito">{datos.porque}</p>
          <div className="mt-7">
            <p className="text-[15px] font-semibold">{datos.ejemplo.t}</p>
            <div className="mt-3 flex gap-[3px]">
              <div className="min-w-0 rounded-l-2xl bg-vino px-3 py-3 text-white transition-[width] duration-500 sm:px-4" style={{ width: `${pct}%` }}><p className="text-xs text-white/80">Para ti, {pct} %</p><p className="font-display whitespace-nowrap text-xl font-semibold tabular-nums sm:text-2xl">{eur((datos.ejemplo.n * pct) / 100)}</p></div>
              <div className="min-w-0 flex-1 rounded-r-2xl bg-linea-fuerte px-3 py-3 text-tinta sm:px-4"><p className="whitespace-nowrap text-xs text-grafito">DKitchen</p><p className="font-display whitespace-nowrap text-base font-semibold leading-7 tabular-nums sm:text-2xl sm:leading-8">{eur((datos.ejemplo.n * (100 - pct)) / 100)}</p></div>
            </div>
          </div>
        </div>
        <div>
          <p className="border-b-2 border-tinta pb-2 text-[15px] font-semibold">Cuándo se paga</p>
          <ol className="divide-y divide-linea-fuerte">
            {datos.momentos.map((m) => (
              <li key={m.cuando} className="grid gap-x-5 gap-y-1 py-4 sm:grid-cols-[132px_1fr]">
                <p className="font-semibold text-vino">{m.cuando}</p>
                <div>
                  <p className="font-semibold leading-snug">{m.t}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-niebla">{m.d}</p>
                  {m.n !== undefined && <p className="mt-1.5 text-sm tabular-nums text-pizarra">Cobras {m.desde && 'desde '}<strong className="text-tinta">{eur(m.n)}{m.u}</strong>, te quedas <strong className="text-vino">{eur((m.n * pct) / 100)}{m.u}</strong></p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <p className="mt-10 text-[15px] font-semibold">Cómo se reparte y qué pone cada uno</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 md:gap-5">
        <Lista mio titulo="Lo haces tú" pct={pct} items={datos.tu} />
        <Lista titulo={datos.dkTitulo ?? 'Lo hace DKitchen'} pct={100 - pct} items={datos.dk} />
      </div>

      {datos.destacado && (
        <div className="mt-5 rounded-[24px] bg-noche p-5 text-white sm:p-8">
          <p className="font-display text-2xl font-semibold leading-tight sm:text-[28px]">{datos.destacado.titulo}</p>
          <div className="mt-5 grid gap-5 md:grid-cols-3 md:gap-8">
            {datos.destacado.columnas.map(([t, d]) => <div key={t} className="border-t border-oro/50 pt-3"><p className="font-semibold text-oro">{t}</p><p className="mt-1 text-[15px] leading-relaxed text-white/75">{d}</p></div>)}
          </div>
        </div>
      )}

      <dl className="mt-8 grid gap-5 md:grid-cols-3 md:gap-8">
        {datos.notas.map(([t, d]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="mt-1 text-[15px] leading-relaxed text-niebla">{d}</dd></div>)}
      </dl>
    </div>
  );
}
