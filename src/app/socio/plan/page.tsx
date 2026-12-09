import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { agenciaHoy, hoyMadrid, lunesDe, miSemana, sumarDias, TIPOS_TAREA } from '@/lib/agencia';
import { guardarPlanAction } from '@/app/socio/agencia-actions';
import { Avisos, NuevaTarea } from '@/components/socio/Tareas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Plan · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5 sm:p-6';
const campo = 'mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm outline-none focus:border-tinta';

/**
 * Plan semanal (0140): el objetivo lo fija el licenciado (sugerido 15 visitas + 30 contactos, decisión de Alex del 09/12)
 * y ve su semana día a día: tareas, seguimientos y negocios en ruta.
 */
export default async function Plan({ searchParams }: { searchParams: Promise<{ semana?: string; e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  const hoy = hoyMadrid();
  const lunes = lunesDe(/^\d{4}-\d{2}-\d{2}$/.test(sp.semana ?? '') ? sp.semana! : hoy);
  const [dia, semana] = await Promise.all([agenciaHoy(jwt).catch(() => null), miSemana(jwt, lunes).catch(() => [])]);
  const plan = dia?.plan ?? { visitas: 15, contactos: 30, zona: null, propio: false };
  const volver = `/socio/plan?semana=${lunes}`;
  const etiqueta = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Mi Agencia · Plan</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">Tu plan de la semana</h1>
        <p className="mt-1 max-w-2xl text-sm text-pizarra">Tú decides tu ritmo. Lo que cuenta es que sea constante: pocas visitas cada día venden más que muchas un solo día.</p>
      </header>
      <Avisos e={sp.e} ok={sp.ok} textoOk="Objetivo guardado." />

      <section className={tarjeta}>
        <p className="text-sm font-semibold">Tu objetivo semanal</p>
        <p className="mt-1 text-xs text-pizarra">{plan.propio ? 'Lo fijaste tú. Puedes cambiarlo cuando quieras.' : 'Sugerido para empezar. Cámbialo a tu ritmo.'}</p>
        <form action={guardarPlanAction} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
          <label className="text-sm font-medium">Visitas
            <input type="number" name="visitas" min={1} max={200} required defaultValue={plan.visitas} className={campo} />
          </label>
          <label className="text-sm font-medium">Contactos
            <input type="number" name="contactos" min={1} max={500} required defaultValue={plan.contactos} className={campo} />
          </label>
          <label className="text-sm font-medium">Zona en la que trabajas (opcional)
            <input name="zona" maxLength={80} defaultValue={plan.zona ?? ''} placeholder="Ej.: Baza centro y Caniles" className={campo} />
          </label>
          <button className="rounded-full bg-carbon px-5 py-3 text-sm font-semibold text-white">Guardar</button>
        </form>
        {dia && <p className="mt-3 text-sm">Esta semana llevas <strong>{dia.semana.visitas}</strong> de {plan.visitas} visitas y <strong>{dia.semana.contactos}</strong> de {plan.contactos} contactos.</p>}
      </section>

      <section className={tarjeta}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Semana del {etiqueta(lunes)}</p>
          <div className="flex gap-2 text-xs font-semibold">
            <Link href={`/socio/plan?semana=${sumarDias(lunes, -7)}`} className="rounded-full bg-papel px-3 py-1.5">← Anterior</Link>
            {lunes !== lunesDe(hoy) && <Link href="/socio/plan" className="rounded-full bg-papel px-3 py-1.5">Esta semana</Link>}
            <Link href={`/socio/plan?semana=${sumarDias(lunes, 7)}`} className="rounded-full bg-papel px-3 py-1.5">Siguiente →</Link>
          </div>
        </div>
        <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {semana.map((d) => {
            const vacio = !d.tareas.length && !d.seguimientos.length && !d.ruta;
            return (
              <li key={d.dia} className={`rounded-2xl p-4 ring-1 ${d.dia === hoy ? 'bg-oro/10 ring-oro/50' : d.dia < hoy ? 'bg-papel/60 ring-linea' : 'bg-white ring-linea'}`}>
                <p className="text-sm font-semibold capitalize">{etiqueta(d.dia)}{d.dia === hoy ? ' · hoy' : ''}</p>
                {d.ruta > 0 && <p className="mt-1 text-xs text-pizarra">{d.ruta} {d.ruta === 1 ? 'negocio' : 'negocios'} en ruta</p>}
                {d.seguimientos.map((s) => <p key={s.id} className="mt-1 text-xs"><Link href={`/socio/prospeccion/${s.id}`} className="font-semibold underline">{s.nombre}</Link>{s.accion ? ` · ${s.accion}` : ''}</p>)}
                {d.tareas.map((t) => <p key={t.id} className={`mt-1 text-xs ${t.hecha ? 'text-niebla line-through' : ''}`}>{t.hora ? `${t.hora.slice(0, 5)} · ` : ''}{TIPOS_TAREA[t.tipo] ?? t.tipo}: {t.titulo}</p>)}
                {vacio && <p className="mt-1 text-xs text-niebla">Nada previsto.</p>}
                {d.dia >= hoy && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-vino">+ Tarea este día</summary>
                    <div className="mt-2"><NuevaTarea volver={volver} hoy={hoy} fecha={d.dia} compacta /></div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-niebla">La ruta y los seguimientos se ponen desde la ficha de cada negocio en Prospección.</p>
      </section>
    </div>
  );
}
