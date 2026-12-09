import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { agenciaHoy, hoyMadrid } from '@/lib/agencia';
import { rutaSiBloqueada } from '@/lib/licencia-cobro';
import PuestaEnMarcha from '@/components/socio/PuestaEnMarcha';
import { Avisos, NuevaTarea, TareaFila } from '@/components/socio/Tareas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hoy · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5 sm:p-6';
const titulo = 'text-xs font-semibold uppercase tracking-[0.2em] text-vino';

function Progreso({ etiqueta, hecho, meta }: { etiqueta: string; hecho: number; meta: number }) {
  const pct = Math.min(100, Math.round((hecho / Math.max(meta, 1)) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{etiqueta}</span><span className="font-display text-lg font-semibold">{hecho}<span className="text-sm text-niebla"> / {meta}</span></span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-papel"><div className={`h-full rounded-full ${pct >= 100 ? 'bg-exito' : 'bg-vino'}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/**
 * Hoy · orden del día del licenciado (0140). Se monta solo: propuestas que acaban de abrir, seguimientos que tocan,
 * tareas, ruta, tickets de sus clientes y el repaso. Arriba, cómo va la semana frente a su objetivo.
 */
export default async function Hoy({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  const [dia, bloqueo] = await Promise.all([agenciaHoy(jwt).catch(() => null), rutaSiBloqueada(jwt).catch(() => null)]);
  const hoy = dia?.hoy ?? hoyMadrid();
  const fecha = new Date(`${hoy}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  if (!dia) return <div className={tarjeta}><p className="text-sm text-pizarra">No se pudo cargar tu día. Recarga la página en unos segundos.</p></div>;

  const pendientes = dia.calientes.length + dia.seguimientos.length + dia.tareas.length + dia.ruta.length + (dia.tickets > 0 ? 1 : 0);
  return (
    <div className="space-y-6">
      <header>
        <p className={titulo}>Hoy · {fecha}</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">{bloqueo ? 'Hoy: un paso más hacia tu primera alta' : pendientes ? `Tienes ${pendientes} ${pendientes === 1 ? 'cosa' : 'cosas'} para hoy` : 'Sin pendientes para hoy'}</h1>
        <p className="mt-1 max-w-2xl text-sm text-pizarra">Por orden: lo que más vende primero. Al terminar cada cosa, márcala; lo que no hagas, pásalo a mañana para que no se pierda.</p>
      </header>
      <Avisos e={sp.e} ok={sp.ok} textoOk="Tarea guardada." />

      {bloqueo && <PuestaEnMarcha ruta={bloqueo} />}

      <section className={tarjeta}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className={titulo}>Tu semana</p>
          <Link href="/socio/plan" className="text-xs font-semibold text-vino underline">{dia.plan.propio ? 'Cambiar objetivo' : 'Fija tu objetivo'} →</Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Progreso etiqueta="Visitas" hecho={dia.semana.visitas} meta={dia.plan.visitas} />
          <Progreso etiqueta="Contactos" hecho={dia.semana.contactos} meta={dia.plan.contactos} />
          <div className="flex items-baseline justify-between text-sm"><span className="font-medium">Altas esta semana</span><span className="font-display text-lg font-semibold">{dia.semana.altas}</span></div>
        </div>
        {!dia.plan.propio && <p className="mt-3 text-xs text-pizarra">Objetivo sugerido: {dia.plan.visitas} visitas y {dia.plan.contactos} contactos por semana. Ajústalo a tu ritmo en Plan.</p>}
        <p className="mt-2 text-xs text-niebla">Cuentan las visitas y los contactos (llamada, WhatsApp, mensaje o correo) que anotas en la ficha de cada negocio en Prospección.</p>
      </section>

      {dia.calientes.length > 0 && (
        <section className={`${tarjeta} border-vino/40`}>
          <p className={titulo}>Han abierto tu propuesta</p>
          <p className="mt-1 text-sm text-pizarra">Es el mejor momento para llamar: la tienen fresca. Llama hoy, no mañana.</p>
          <ul className="mt-3 divide-y divide-linea">
            {dia.calientes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline">{p.nombre}</Link>
                <span className="text-xs text-pizarra">{p.vistas} {p.vistas === 1 ? 'vez' : 'veces'} · última {new Date(p.vista_en).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dia.seguimientos.length > 0 && (
        <section className={tarjeta}>
          <p className={titulo}>Seguimientos que tocan</p>
          <ul className="mt-3 divide-y divide-linea">
            {dia.seguimientos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline">{p.nombre}</Link>
                  <p className="text-xs text-pizarra">{p.accion || 'Siguiente paso sin escribir: ábrelo y decide'}{p.vencido ? ' · atrasado' : ''}</p>
                </div>
                {p.telefono && <a href={`tel:${p.telefono.replace(/\s/g, '')}`} className="rounded-full bg-papel px-3 py-1.5 text-xs font-semibold">Llamar</a>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {dia.ruta.length > 0 && (
        <section className={tarjeta}>
          <p className={titulo}>Tu ruta de hoy</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
            {dia.ruta.map((p) => <li key={p.id}><Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline">{p.nombre}</Link>{p.direccion ? <span className="text-pizarra"> · {p.direccion}</span> : null}</li>)}
          </ol>
        </section>
      )}

      <section className={tarjeta}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className={titulo}>Tareas de hoy</p>
          <Link href="/socio/tareas" className="text-xs font-semibold text-vino underline">Todas mis tareas →</Link>
        </div>
        {dia.tareas.length
          ? <ul className="mt-2 divide-y divide-linea">{dia.tareas.map((t) => <TareaFila key={t.id} t={t} volver="/socio/hoy" hoy={hoy} />)}</ul>
          : <p className="mt-2 text-sm text-pizarra">No tienes tareas para hoy.</p>}
        <details className="mt-4 rounded-2xl bg-papel p-4">
          <summary className="cursor-pointer text-sm font-semibold">+ Añadir una tarea</summary>
          <div className="mt-3"><NuevaTarea volver="/socio/hoy" hoy={hoy} compacta /></div>
        </details>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/socio#tickets" className={`${tarjeta} block`}>
          <p className={titulo}>Tickets de tus clientes</p>
          <p className="font-display mt-1 text-2xl font-semibold">{dia.tickets}</p>
          <p className="text-xs text-pizarra">{dia.tickets ? 'Sin responder. Tus clientes esperan tu respuesta.' : 'Ninguno pendiente.'}</p>
        </Link>
        <Link href="/academia#entrenador" className={`${tarjeta} block`}>
          <p className={titulo}>Entrenador diario</p>
          <p className="font-display mt-1 text-2xl font-semibold">{Math.min(dia.repaso.hoy, 10)}<span className="text-sm text-niebla"> / 10</span></p>
          <p className="text-xs text-pizarra">{dia.repaso.hoy >= 10 ? `Hecho hoy. Racha de ${dia.repaso.racha} ${dia.repaso.racha === 1 ? 'día' : 'días'}.` : '5 minutos de repaso para no perder agilidad con las objeciones.'}</p>
        </Link>
      </section>

      {!pendientes && !bloqueo && (
        <section className={`${tarjeta} bg-papel`}>
          <p className={titulo}>Sugerencia para hoy</p>
          <p className="mt-2 text-sm">Abre Prospección, elige 5 negocios de tu zona y ponlos en la ruta de mañana. Cada visita que anotes suma a tu semana.</p>
          <Link href="/socio/prospeccion" className="mt-3 inline-block rounded-full bg-carbon px-5 py-2.5 text-sm font-semibold text-white">Ir a Prospección</Link>
        </section>
      )}
    </div>
  );
}
