import { Suspense } from 'react';
import Link from 'next/link';
import { Icono } from '@/components/panel/Iconos';
import type { Dia } from '@/lib/agencia';
import { carteraAgencia, ingresosAgencia, type MesIngresos } from '@/lib/panel-agencia';

/**
 * Datos del panel de Mi Agencia: cuatro cifras, lo cobrado en seis meses y el embudo. Lo de Stripe llega aparte
 * (Suspense) para que el panel se abra al momento. Colores del gráfico validados para daltonismo (#A3184A y #C08A2E).
 */
const QUEDAS = '#A3184A';
const TARIFA = '#C08A2E';
const eur = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const tarjeta = 'rounded-[24px] border border-linea bg-white';
const mesCorto = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' }).replace('.', '');
const mesLargo = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function Cifra({ href, icono, titulo, valor, pie, children }: { href: string; icono: string; titulo: string; valor: React.ReactNode; pie: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Link href={href} className={`${tarjeta} group flex min-h-[148px] flex-col p-4 sm:p-5`}>
      <span className="flex items-start justify-between gap-2 text-sm font-medium text-pizarra">{titulo}<Icono n={icono} className="h-5 w-5 shrink-0 text-vino/70 transition-transform group-hover:-translate-y-0.5" /></span>
      <span className="mt-2 block font-display text-[28px] font-semibold leading-none tabular-nums sm:text-[34px]">{valor}</span>
      {children}
      <span className="mt-auto block pt-3 text-[13px] leading-snug text-pizarra">{pie}</span>
    </Link>
  );
}

async function CifraCobro({ jwt }: { jwt: string }) {
  const g = await ingresosAgencia(jwt);
  const mes = g.meses[g.meses.length - 1];
  if (!g.conectado) return <Cifra href="/socio/cobro" icono="cobro" titulo="Te quedas este mes" valor="0 €" pie="Conecta tu Stripe para empezar a cobrar." />;
  if (g.error) return <Cifra href="/socio/cobro" icono="cobro" titulo="Te quedas este mes" valor="–" pie="Stripe no responde ahora. Recarga en un minuto." />;
  return <Cifra href="/socio/cobro" icono="cobro" titulo="Te quedas este mes" valor={eur(mes.base - mes.tarifa)} pie={`De ${eur(mes.base)} cobrados, sin IVA.`} />;
}

export async function Cifras({ jwt, dia }: { jwt: string; dia: Dia }) {
  const c = await carteraAgencia(jwt);
  const pct = Math.min(100, Math.round((dia.semana.visitas / Math.max(dia.plan.visitas, 1)) * 100));
  return (
    <section aria-label="Tus cifras" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <Suspense fallback={<div className={`${tarjeta} min-h-[148px] animate-pulse`} />}><CifraCobro jwt={jwt} /></Suspense>
      <Cifra href="/socio" icono="clientes" titulo="Clientes activos" valor={c?.activos ?? '–'}
        pie={!c ? 'No se han podido cargar.' : c.enPrueba ? `${c.enPrueba} en prueba · ${c.clientes} en total` : dia.semana.altas ? `${dia.semana.altas} ${dia.semana.altas === 1 ? 'alta' : 'altas'} esta semana` : `${c.clientes} en total`} />
      <Cifra href="/socio/prospeccion" icono="diana" titulo="Negocios en marcha" valor={c?.enMarcha ?? '–'}
        pie={!c ? 'No se han podido cargar.' : c.abiertas ? `${c.abiertas} ${c.abiertas === 1 ? 'ha' : 'han'} abierto tu propuesta` : 'Visitados, con propuesta o interesados.'} />
      <Cifra href="/socio/plan" icono="calendario" titulo="Visitas esta semana" valor={<>{dia.semana.visitas}<span className="text-lg text-pizarra"> de {dia.plan.visitas}</span></>}
        pie={`${dia.semana.contactos} de ${dia.plan.contactos} contactos`}>
        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-papel" aria-hidden><span className={`dk-barra-h block h-full rounded-full ${pct >= 100 ? 'bg-exito' : 'bg-vino'}`} style={{ width: `${pct}%` }} /></span>
      </Cifra>
    </section>
  );
}

/** Tope del eje: 1, 2 o 5 × 10ⁿ por encima del máximo. Sin datos, 1.000 €. */
function tope(max: number): number {
  if (max <= 0) return 100_000;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= max) ?? max;
}

function Columna({ m, max, i, ultimo }: { m: MesIngresos; max: number; i: number; ultimo: boolean }) {
  const quedas = m.base - m.tarifa;
  const alto = `${(m.base / max) * 100}%`;
  return (
    <li tabIndex={0} aria-label={`${mesLargo(m.mes)}: te quedas ${eur(quedas)} de ${eur(m.base)} cobrados`} className="group relative flex h-full flex-1 flex-col justify-end rounded-xl outline-none hover:bg-crema/70 focus-visible:bg-crema">
      <span className="dk-barra mx-auto flex w-full max-w-[34px] flex-col justify-end gap-[2px]" style={{ height: alto, animationDelay: `${i * 60}ms` }}>
        {m.tarifa > 0 && <span className="block rounded-t-[4px]" style={{ flexGrow: m.tarifa, background: TARIFA }} />}
        {quedas > 0 && <span className={`block ${m.tarifa > 0 ? '' : 'rounded-t-[4px]'}`} style={{ flexGrow: quedas, background: QUEDAS }} />}
      </span>
      {ultimo && m.base > 0 && <span className="absolute inset-x-0 text-center text-xs font-semibold tabular-nums" style={{ bottom: `calc(${alto} + 6px)` }}>{eur(m.base)}</span>}
      <span aria-hidden className={`pointer-events-none absolute bottom-full z-10 mb-1 w-44 rounded-2xl bg-noche p-3 text-xs text-white opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${i < 2 ? 'left-0' : i > 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>
        <span className="block font-semibold first-letter:uppercase">{mesLargo(m.mes)}</span>
        <span className="mt-1.5 flex justify-between gap-2"><span className="text-white/70">Cobrado</span><span className="tabular-nums">{eur(m.base)}</span></span>
        <span className="flex justify-between gap-2"><span className="text-white/70">Tarifa de uso</span><span className="tabular-nums">{eur(m.tarifa)}</span></span>
        <span className="flex justify-between gap-2 font-semibold"><span>Te quedas</span><span className="tabular-nums">{eur(quedas)}</span></span>
      </span>
    </li>
  );
}

async function Ingresos({ jwt }: { jwt: string }) {
  const g = await ingresosAgencia(jwt);
  const max = tope(Math.max(...g.meses.map((m) => m.base)));
  const vacio = g.meses.every((m) => m.base === 0);
  return (
    <section className={`${tarjeta} flex flex-col p-5 sm:p-6`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Lo que has cobrado</h2>
        <ul className="flex gap-4 text-xs text-pizarra">
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: QUEDAS }} />Te quedas</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: TARIFA }} />Tarifa de uso</li>
        </ul>
      </div>
      <p className="mt-1 text-sm text-pizarra">Últimos seis meses, sin IVA.</p>
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="flex h-48 flex-col justify-between text-right xl:h-60 text-[11px] leading-none tabular-nums text-pizarra" aria-hidden><span className="-translate-y-1/2">{eur(max)}</span><span>{eur(max / 2)}</span><span className="translate-y-1/2">0 €</span></div>
        <div className="relative h-48 xl:h-60">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden><span className="border-t border-linea" /><span className="border-t border-linea" /><span className="border-t border-linea-fuerte" /></div>
          <ol className="relative flex h-full gap-1 sm:gap-3">{g.meses.map((m, i) => <Columna key={m.mes} m={m} max={max} i={i} ultimo={i === g.meses.length - 1} />)}</ol>
          {vacio && (
            <div className="absolute inset-0 flex items-center justify-center p-3">
              <p className="max-w-[270px] rounded-2xl bg-white px-4 py-3 text-center text-sm ring-1 ring-linea">
                {g.error ? 'Stripe no responde ahora. Recarga en un minuto.'
                  : g.conectado ? 'Tu primer cobro aparecerá aquí en cuanto un cliente te pague.'
                  : <>Cuando conectes tu cobro, verás aquí cada euro que entra. <Link href="/socio/cobro" className="font-semibold text-vino underline underline-offset-2">Ir a Cobro</Link></>}
              </p>
            </div>
          )}
        </div>
        <span />
        <ol className="mt-3 flex gap-1 text-center text-xs text-pizarra sm:gap-3" aria-hidden>{g.meses.map((m) => <li key={m.mes} className="flex-1 first-letter:uppercase">{mesCorto(m.mes)}</li>)}</ol>
      </div>
      {!vacio && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-vino">Ver en tabla</summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead className="text-xs text-pizarra"><tr><th className="py-1 font-medium">Mes</th><th className="font-medium">Cobrado</th><th className="font-medium">Tarifa</th><th className="font-medium">Te quedas</th></tr></thead>
            <tbody>{g.meses.map((m) => <tr key={m.mes} className="border-t border-linea"><td className="py-1.5 capitalize">{mesCorto(m.mes)}</td><td>{eur(m.base)}</td><td>{eur(m.tarifa)}</td><td className="font-semibold">{eur(m.base - m.tarifa)}</td></tr>)}</tbody>
          </table>
        </details>
      )}
    </section>
  );
}

async function Embudo({ jwt, cerrado }: { jwt: string; cerrado: boolean }) {
  const c = await carteraAgencia(jwt);
  const max = Math.max(1, ...(c?.etapas.map((e) => e.n) ?? []));
  const total = c?.etapas.reduce((s, e) => s + e.n, 0) ?? 0;
  return (
    <section className={`${tarjeta} flex flex-col p-5 sm:p-6`}>
      <h2 className="font-display text-xl font-semibold">Tu embudo de ventas</h2>
      <p className="mt-1 text-sm text-pizarra">{!c ? 'No se ha podido cargar. Recarga la página.' : total ? `${total} ${total === 1 ? 'negocio' : 'negocios'} en tu cartera.` : 'En qué punto está cada negocio de tu cartera.'}</p>
      <ol className="mt-5 grid gap-3.5">
        {c?.etapas.map((e, i) => (
          <li key={e.nombre}>
            <span className="flex items-baseline justify-between gap-2 text-sm"><span>{e.nombre}</span><span className="font-semibold tabular-nums">{e.n}</span></span>
            <span className="mt-1.5 block h-2.5 rounded-[4px] bg-papel" aria-hidden>{e.n > 0 && <span className="dk-barra-h block h-full rounded-[4px]" style={{ width: `${Math.max(3, (e.n / max) * 100)}%`, background: QUEDAS, animationDelay: `${i * 60}ms` }} />}</span>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-5 text-sm">{cerrado
        ? <span className="flex items-center gap-2 text-pizarra"><Icono n="candado" className="h-4 w-4 shrink-0 text-vino" />Se abre al terminar tu puesta en marcha.</span>
        : <Link href="/socio/prospeccion" className="font-semibold text-vino underline underline-offset-2">{total ? 'Ver mis negocios' : 'Añadir mi primer negocio'} →</Link>}</p>
    </section>
  );
}

export function Graficos({ jwt, cerrado }: { jwt: string; cerrado: boolean }) {
  const hueco = <div className={`${tarjeta} min-h-[320px] animate-pulse`} />;
  return (
    <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
      <Suspense fallback={hueco}><Ingresos jwt={jwt} /></Suspense>
      <Suspense fallback={hueco}><Embudo jwt={jwt} cerrado={cerrado} /></Suspense>
    </div>
  );
}
