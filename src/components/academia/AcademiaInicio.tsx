'use client';

import { useState, type ReactNode } from 'react';
import Entrenador, { type Lanzar } from '@/components/academia/Entrenador';
import Leccion, { type LeccionVista, type DatosCalc } from '@/components/academia/Leccion';
import EntrenadorDiario, { type Dias, type DatosDinero } from '@/components/academia/EntrenadorDiario';
import type { RutaLicencia } from '@/lib/licencia-cobro';

/**
 * Academia (01/11; rehecha 02/11, 0116): una RUTA, no tarjetas sueltas. Contrato firmado → 8 lecciones
 * interactivas (teoría con ejemplos, preguntas corregidas en el servidor, ordenar, calculadoras) → tests N1–N3
 * con banco ampliado (se abren al terminar las lecciones) → escenarios a pie y digitales (E5–E6 ramificados de
 * práctica) → habilitación por dirección. 0137 (09/12): el licenciado sigue una ruta con candados (cobro listo →
 * lecciones en orden → tests → escenarios → 3 días de Entrenador diario → certificado), y el Entrenador diario
 * sustituye a las tarjetas de «Repaso rápido».
 */
type Bloque = { mejor: number; aprobado: boolean; intentos: number };
export type EstadoAcademia = { bloques: Record<string, Bloque>; cumple: boolean; rol: string; alex: boolean; licenciado?: boolean };
export type Contrato = { firmado: boolean; simulacion: boolean; fecha: string | null } | null;

const ESC = [['E1', 'Hamburguesería del Puerto', 'Signature'], ['E2', 'Mesón Los Arcos', 'Carta QR'], ['E3', 'Bodega La Parra', 'Experience'], ['E4', 'Casa Paco', 'Piloto o abandonar']] as const;
const ESC_EXTRA = [['E5', 'Cafetería La Plaza', 'Decide la madre, lleva las redes la hija'], ['E6', 'Hotel Alcazaba', 'Llegar al decisor · Sala + Experience']] as const;

function Mini({ n, ok }: { n: number | null; ok: boolean }) {
  const C = 2 * Math.PI * 16;
  return (
    <span className="relative grid h-11 w-11 shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90"><circle cx="20" cy="20" r="16" fill="none" stroke="#E6E6E2" strokeWidth="4" />
        {n !== null && <circle cx="20" cy="20" r="16" fill="none" stroke={ok ? '#2F8F6B' : '#D9B25C'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(n / 100) * C} ${C}`} className="dk-anillo" style={{ ['--l' as string]: `${C}` }} />}</svg>
      <b className="text-[11px]">{n === null ? '—' : ok ? '✓' : n}</b>
    </span>
  );
}

function Hito({ n, titulo, valor, ok, activo }: { n: number; titulo: string; valor: string; ok: boolean; activo: boolean }) {
  return (
    <li className={`min-w-0 rounded-2xl p-3 ring-1 ${ok ? 'bg-exito/20 ring-exito/50' : activo ? 'bg-oro/15 ring-oro/60' : 'bg-white/[0.05] ring-white/10'}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">{ok ? '✓ Hecho' : activo ? 'Ahora' : `Paso ${n}`}</p>
      <p className="mt-0.5 text-sm font-semibold text-white">{titulo}</p>
      <p className="text-xs text-white/70">{valor}</p>
    </li>
  );
}

const BLOQUE: Record<string, string> = { L1: 'Arranque', L2: 'Producto', L3: 'Producto', L4: 'Producto', L5: 'Calle', L6: 'Objeciones', L7: 'Calle', L8: 'Cierre' };

export default function AcademiaInicio({ estado, lecciones, datos, contrato, ruta, diario, dinero, guias = null, novedades = null }: {
  estado: EstadoAcademia; lecciones: LeccionVista[]; datos: DatosCalc; contrato: Contrato;
  ruta: RutaLicencia | null; diario: Dias; dinero: DatosDinero;
  /** 09/12: manual de Mi Agencia (solo licenciados) y consejos/novedades; vienen del servidor. */
  guias?: ReactNode; novedades?: ReactNode;
}) {
  const [lanzar, setLanzar] = useState<Lanzar | null>(null);
  const [leccion, setLeccion] = useState<LeccionVista | null>(null);
  const b = (k: string) => estado.bloques[k];
  const dir = estado.rol === 'direccion';
  const lecHechas = lecciones.filter((l) => b(`${l.id}:leccion`)?.aprobado).length;
  const tests = (['N1', 'N2', 'N3'] as const).map((n) => ({ n, x: b(`${n}:test`) }));
  const testsOk = tests.filter((t) => (t.x?.mejor ?? 0) >= 90).length;
  const escOk = ESC.reduce((s, [e]) => s + (b(`${e}:pie`)?.aprobado ? 1 : 0) + (b(`${e}:digital`)?.aprobado ? 1 : 0), 0);
  // 0135: el licenciado aceptó su contrato de licencia al pagar. 0137: no vende hasta tener el cobro listo y el certificado.
  const lic = !!estado.licenciado;
  const firmado = dir || lic || !!contrato?.firmado;
  const cobroOk = !lic || (!!ruta?.cobro && !!ruta?.prueba);
  const diasOk = Math.min(diario.completos, 3);
  const certOk = !!ruta?.certificada_en;
  const total = lic ? 2 + lecciones.length + 3 + 8 + 3 : 1 + lecciones.length + 3 + 8;
  const hechos = lic ? (ruta?.cobro ? 1 : 0) + (ruta?.prueba ? 1 : 0) + lecHechas + testsOk + escOk + diasOk : (firmado ? 1 : 0) + lecHechas + testsOk + escOk;
  const pct = Math.round(hechos / total * 100);
  // 10/12: con el certificado (de la Academia o dado por dirección) queda todo abierto para repasar en cualquier orden.
  const testsAbiertos = dir || certOk || lecHechas === lecciones.length;
  // Lecciones en orden; al licenciado, de la L2 en adelante solo con su cobro listo (lo comprueba también la base).
  const candadoDe = (idx: number): string | null => {
    if (dir || certOk || idx === 0) return null;
    if (!b(`${lecciones[idx - 1].id}:leccion`)?.aprobado) return `Se abre al completar la ${lecciones[idx - 1].id}`;
    if (!cobroOk) return 'Se abre al activar tu cobro (Stripe y la prueba de 1 €)';
    return null;
  };

  if (leccion) return <Leccion l={leccion} datos={datos} hecha={!!b(`${leccion.id}:leccion`)?.aprobado} cerrar={() => setLeccion(null)} />;
  if (lanzar) return <Entrenador lanzar={lanzar} cerrar={() => setLanzar(null)} />;
  const siguienteIdx = lecciones.findIndex((l) => !b(`${l.id}:leccion`)?.aprobado);
  const siguiente = siguienteIdx >= 0 && !candadoDe(siguienteIdx) ? lecciones[siguienteIdx] : undefined;

  return (
    <div className="space-y-8">
      <section className="dk-carta overflow-hidden rounded-[28px] bg-noche p-6 text-white sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-oro">Tu ruta para vender con DKitchen</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <p className="font-display text-4xl font-bold sm:text-5xl"><span className="cv-cifra">{pct}</span> %</p>
          <p className="max-w-md text-sm text-white/70">{estado.rol === 'en_formacion' ? (estado.cumple ? 'Lo tienes todo: dirección revisa tu ficha y te habilita para vender.' : 'Contrato, 8 lecciones, los 3 tests al 90 % y los 4 escenarios a pie y en digital. Después, el OK de dirección.') : dir ? 'Vista de dirección: todo abierto para revisar.' : lic ? (certOk ? (cobroOk ? (ruta?.habilitada ? 'Certificado. Ya puedes dar de alta a locales desde Mi Agencia. Toda la Academia está abierta: repasa lo que quieras.' : 'Certificado. Termina tu puesta en marcha en Mi Agencia para abrir tus altas. Toda la Academia está abierta.') : 'Certificado. Te falta dejar tu cobro listo para poder vender.') : !cobroOk ? 'Empieza por la L1 y deja tu cobro listo en Mi Agencia → Cobro: sin eso no se abre la L2.' : 'Lecciones en orden, tests al 90 %, escenarios y 3 días de Entrenador diario. Al terminar, el certificado abre tus altas solo.') : 'Ya estás habilitado. Sigue entrenando: cada intento cuenta.'}</p>
        </div>
        <div className="dk-barra-prog mt-4 h-2.5 overflow-hidden rounded-full bg-white/10"><span style={{ width: `${Math.max(3, pct)}%` }} /></div>
        {lic ? (
          <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Hito n={1} titulo="Cobro listo" valor={cobroOk ? 'Stripe y prueba de 1 €' : !ruta?.cobro ? 'Siguiente: activar Stripe' : 'Siguiente: prueba de 1 €'} ok={cobroOk} activo={!cobroOk} />
            <Hito n={2} titulo="Lecciones" valor={`${lecHechas} de ${lecciones.length}`} ok={lecHechas === lecciones.length} activo={lecHechas < lecciones.length} />
            <Hito n={3} titulo="Tests N1–N3" valor={`${testsOk} de 3 al 90 %`} ok={testsOk === 3} activo={testsAbiertos && testsOk < 3} />
            <Hito n={4} titulo="Escenarios" valor={`${escOk} de 8 aprobados`} ok={escOk === 8} activo={testsAbiertos && testsOk === 3 && escOk < 8} />
            <Hito n={5} titulo="Entrenador" valor={`${diasOk} de 3 días`} ok={diasOk === 3} activo={diasOk < 3} />
            <Hito n={6} titulo="Certificado" valor={certOk ? (ruta?.habilitada ? 'Altas abiertas' : 'Hecho · termina tu puesta en marcha') : 'Al terminar todo'} ok={certOk} activo={false} />
          </ol>
        ) : (
          <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Hito n={0} titulo="Contrato" valor={dir ? 'No aplica a dirección' : lic ? 'Licencia aceptada al pagar' : contrato?.firmado ? `Firmado${contrato.simulacion ? ' (simulación)' : ''}` : 'Sin firmar'} ok={firmado} activo={!firmado} />
            <Hito n={1} titulo="Lecciones" valor={`${lecHechas} de ${lecciones.length}`} ok={lecHechas === lecciones.length} activo={firmado && lecHechas < lecciones.length} />
            <Hito n={2} titulo="Tests N1–N3" valor={`${testsOk} de 3 al 90 %`} ok={testsOk === 3} activo={testsAbiertos && testsOk < 3} />
            <Hito n={3} titulo="Escenarios" valor={`${escOk} de 8 aprobados`} ok={escOk === 8} activo={testsAbiertos && testsOk === 3 && escOk < 8} />
            <Hito n={4} titulo="Habilitación" valor={lic ? 'Ya puedes vender' : estado.cumple ? 'Lista para dirección' : 'Al terminar todo'} ok={lic || estado.rol === 'comercial'} activo={estado.cumple && estado.rol === 'en_formacion'} />
          </ol>
        )}
        {contrato?.firmado && <a href="/academia/contrato-pdf" className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">Descargar mi contrato firmado (PDF)</a>}
      </section>

      <nav aria-label="Secciones de la Academia" className={`sticky ${ruta ? 'top-16 lg:top-2' : 'top-2'} z-20 -mx-1 flex gap-1 overflow-x-auto whitespace-nowrap rounded-full bg-crema/90 p-1 text-[13px] font-semibold backdrop-blur [scrollbar-width:none]`}>
        {[...(guias ? [['#guias', 'Manual']] : []), ['#lecciones', 'Lecciones'], ['#tests', 'Tests'], ['#escenarios', 'Escenarios'], ['#entrenador', 'Entrenador'], ...(novedades ? [['#novedades', 'Novedades']] : [])].map(([h, t]) => (
          <a key={h} href={h} className="shrink-0 rounded-full px-3 py-2 ring-1 ring-linea hover:bg-white">{t}</a>
        ))}
      </nav>

      {guias}

      <section className="scroll-mt-20 space-y-3" id="lecciones">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">Aprende: 8 lecciones</h2>
          {siguiente && <button type="button" onClick={() => setLeccion(siguiente)} className="min-h-[44px] rounded-full bg-vino px-5 text-sm font-semibold text-white" data-testid="seguir-leccion">Seguir por {siguiente.id} →</button>}
        </div>
        <p className="text-sm text-niebla">Cada lección es interactiva: teoría con ejemplos reales, preguntas que se corrigen al momento, ejercicios y calculadoras con números de verdad. Para completarla hay que acertarlo todo.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {lecciones.map((l, idx) => {
            const ok = !!b(`${l.id}:leccion`)?.aprobado;
            const candado = ok ? null : candadoDe(idx);
            return (
              <button key={l.id} type="button" disabled={!!candado} onClick={() => setLeccion(l)} className={`dk-carta flex min-h-[150px] flex-col justify-between rounded-[22px] border p-4 text-left transition enabled:hover:border-vino disabled:cursor-not-allowed ${ok ? 'border-exito/50 bg-exito/5' : candado ? 'border-linea bg-papel opacity-70' : 'border-linea bg-white'}`} data-testid={`abrir-${l.id}`}>
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-vino">{candado ? '🔒 ' : ''}{l.id} · {BLOQUE[l.id] ?? ''} · {l.minutos} min</span>
                <span className="font-display text-lg font-bold leading-snug">{l.titulo}</span>
                <span className="text-xs text-niebla">{ok ? '✓ Completada · repasar' : candado ?? l.objetivo}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="scroll-mt-20 space-y-3" id="tests">
        <h2 className="font-display text-2xl font-bold">Demuéstralo: tests por niveles</h2>
        {!testsAbiertos && <p className="rounded-2xl bg-oro/15 p-3 text-sm">Los tests se abren al completar las 8 lecciones. Llevas {lecHechas}.</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          {tests.map(({ n, x }) => (
            <button key={n} type="button" data-testid={`test-${n}`} disabled={!testsAbiertos} onClick={() => setLanzar({ tipo: 'test', nivel: n, titulo: `Test ${n}` })} className="dk-carta flex items-center gap-3 rounded-[22px] border border-linea bg-white p-4 text-left transition hover:border-vino disabled:cursor-not-allowed disabled:opacity-50">
              <Mini n={x ? x.mejor : null} ok={(x?.mejor ?? 0) >= 90} />
              <span><b className="block font-display text-lg">{n} · {n === 'N1' ? 'Producto y reglas' : n === 'N2' ? 'Calle, digital y ley' : 'Cierre y casos complejos'}</b><span className="text-xs text-niebla">{n === 'N3' ? '12' : '15'} preguntas al azar · aprobado 90 %{x ? ` · mejor ${x.mejor} %` : ''}</span></span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(['N1', 'N2', 'N3'] as const).map((n) => (
            <button key={n} type="button" disabled={!testsAbiertos} onClick={() => setLanzar({ tipo: 'test', nivel: n, practica: true, titulo: `Practicar objeciones · ${n === 'N1' ? 'fácil' : n === 'N2' ? 'intermedio' : 'difícil'}` })} className="min-h-[44px] rounded-full border border-linea bg-white px-4 text-sm font-semibold hover:border-vino disabled:opacity-50">Practicar objeciones {n === 'N1' ? 'fáciles' : n === 'N2' ? 'intermedias' : 'difíciles'}</button>
          ))}
        </div>
      </section>

      <section className="scroll-mt-20 space-y-3" id="escenarios">
        <h2 className="font-display text-2xl font-bold">Véndelo: escenarios reales</h2>
        <p className="text-sm text-niebla">Conversaciones con dueños reales. Cada respuesta tiene consecuencias; romper una regla de «lo que nunca se dice» suspende el escenario aunque el resto esté bien.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[...ESC.map((x) => [...x, false] as const), ...ESC_EXTRA.map((x) => [...x, true] as const)].map(([e, t, obj, extra]) => (
            <div key={e} className={`dk-carta rounded-[22px] border bg-white p-4 ${extra ? 'border-oro/60' : 'border-linea'}`}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-vino">{e} · {obj}{extra ? ' · ramificado · práctica' : ''}</p>
              <p className="font-display text-lg font-bold">{t}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['pie', 'digital'] as const).map((v) => {
                  const x = b(`${e}:${v}`);
                  return (
                    <button key={v} type="button" data-testid={`esc-${e}-${v}`} disabled={!testsAbiertos} onClick={() => setLanzar({ tipo: 'esc', id: e, version: v, titulo: `${t} · ${v === 'pie' ? 'a pie' : 'digital'}` })} className="flex min-h-[52px] items-center gap-2 rounded-2xl bg-papel px-3 py-2 text-left text-sm font-semibold hover:ring-1 hover:ring-vino disabled:opacity-50">
                      <Mini n={x ? x.mejor : null} ok={!!x?.aprobado} />{v === 'pie' ? 'A pie' : 'Digital'}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <EntrenadorDiario inicial={diario} licenciado={lic} dinero={dinero} />

      {novedades}
    </div>
  );
}
