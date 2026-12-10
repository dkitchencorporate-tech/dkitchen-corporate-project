import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { agenciaHoy, hoyMadrid } from '@/lib/agencia';
import { rutaSiBloqueada } from '@/lib/licencia-cobro';
import { identidadActual } from '@/lib/sesion';
import PuestaEnMarcha from '@/components/socio/PuestaEnMarcha';
import { Cifras, Graficos } from '@/components/socio/PanelDatos';
import { Avisos, NuevaTarea, TareaFila } from '@/components/socio/Tareas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Panel · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[24px] border border-linea bg-white p-5 sm:p-6';
const titulo = 'font-display text-xl font-semibold';
const enlace = 'text-sm font-semibold text-vino underline underline-offset-2';

/**
 * Panel de Mi Agencia (0140; rehecho el 10/12/2026): puesta en marcha mientras falte algo, las cifras del negocio y,
 * debajo, el orden del día, que se monta solo: propuestas recién abiertas, seguimientos, ruta y tareas.
 */
export default async function Panel({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  const [dia, bloqueo, yo] = await Promise.all([agenciaHoy(jwt).catch(() => null), rutaSiBloqueada(jwt).catch(() => null), identidadActual().catch(() => null)]);
  const hoy = dia?.hoy ?? hoyMadrid();
  const fecha = new Date(`${hoy}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  if (!dia) return <div className={tarjeta}><p className="text-sm text-pizarra">No se pudo cargar tu panel. Recarga la página en unos segundos.</p></div>;

  const nombre = (yo?.nombre ?? '').trim().split(' ')[0];
  const pendientes = dia.calientes.length + dia.seguimientos.length + dia.tareas.length + dia.ruta.length;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-pizarra first-letter:uppercase">{fecha}</p>
          <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl">Hola{nombre ? `, ${nombre}` : ''}</h1>
        </div>
        {!bloqueo && (
          <div className="flex w-full gap-2 sm:w-auto">
            <Link href="/socio" className="inline-flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-full bg-vino px-5 text-sm font-semibold text-white sm:flex-none">Dar de alta un cliente</Link>
            <Link href="/socio/prospeccion" className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-linea-fuerte hover:bg-papel sm:flex-none">Prospección</Link>
          </div>
        )}
      </header>
      <Avisos e={sp.e} ok={sp.ok} textoOk="Tarea guardada." />

      {bloqueo && <PuestaEnMarcha ruta={bloqueo} />}

      <Cifras jwt={jwt} dia={dia} />
      <Graficos jwt={jwt} cerrado={!!bloqueo} />

      <div className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className={tarjeta}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={titulo}>{pendientes ? `Para hoy: ${pendientes} ${pendientes === 1 ? 'cosa' : 'cosas'}` : 'Para hoy'}</h2>
            <Link href="/socio/tareas" className={enlace}>Todas mis tareas</Link>
          </div>

          {dia.calientes.length > 0 && (
            <div className="mt-4 rounded-2xl bg-vino/[0.06] p-4 ring-1 ring-vino/20">
              <p className="font-semibold">Han abierto tu propuesta: llama hoy</p>
              <ul className="mt-1 divide-y divide-vino/10">
                {dia.calientes.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline underline-offset-2">{p.nombre}</Link>
                    <span className="text-xs text-pizarra">{p.vistas} {p.vistas === 1 ? 'vez' : 'veces'} · {new Date(p.vista_en).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dia.seguimientos.length > 0 && (
            <div className="mt-5">
              <p className="text-sm font-medium text-pizarra">Seguimientos</p>
              <ul className="mt-1 divide-y divide-linea">
                {dia.seguimientos.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline underline-offset-2">{p.nombre}</Link>
                      <p className="text-xs text-pizarra">{p.accion || 'Siguiente paso sin escribir: ábrelo y decide'}{p.vencido ? ' · atrasado' : ''}</p>
                    </div>
                    {p.telefono && <a href={`tel:${p.telefono.replace(/\s/g, '')}`} className="inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-papel px-4 text-xs font-semibold">Llamar</a>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dia.ruta.length > 0 && (
            <div className="mt-5">
              <p className="text-sm font-medium text-pizarra">Tu ruta</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
                {dia.ruta.map((p) => <li key={p.id}><Link href={`/socio/prospeccion/${p.id}`} className="font-semibold underline underline-offset-2">{p.nombre}</Link>{p.direccion ? <span className="text-pizarra"> · {p.direccion}</span> : null}</li>)}
              </ol>
            </div>
          )}

          {dia.tareas.length > 0 && (
            <div className="mt-5">
              <p className="text-sm font-medium text-pizarra">Tareas</p>
              <ul className="divide-y divide-linea">{dia.tareas.map((t) => <TareaFila key={t.id} t={t} volver="/socio/hoy" hoy={hoy} />)}</ul>
            </div>
          )}

          {!pendientes && <p className="mt-3 text-sm text-pizarra">{bloqueo ? 'Hoy lo importante es tu puesta en marcha. Si quieres, apunta aquí lo que no se te puede olvidar.' : 'Nada pendiente. Elige 5 negocios de tu zona en Prospección y ponlos en la ruta de mañana.'}</p>}
          <details className="mt-4 rounded-2xl bg-papel p-4">
            <summary className="cursor-pointer text-sm font-semibold">Añadir una tarea</summary>
            <div className="mt-3"><NuevaTarea volver="/socio/hoy" hoy={hoy} compacta /></div>
          </details>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Link href="/socio#tickets" className={`${tarjeta} flex items-center justify-between gap-4`}>
            <span><span className={`${titulo} block`}>Ayuda a tus clientes</span><span className="mt-1 block text-sm text-pizarra">{dia.tickets ? 'Esperan tu respuesta.' : 'Nadie espera respuesta.'}</span></span>
            <span className={`font-display text-3xl font-semibold tabular-nums ${dia.tickets ? 'text-vino' : ''}`}>{dia.tickets}</span>
          </Link>
          <Link href="/academia#entrenador" className={`${tarjeta} flex items-center justify-between gap-4`}>
            <span><span className={`${titulo} block`}>Entrenador de hoy</span><span className="mt-1 block text-sm text-pizarra">{dia.repaso.hoy >= 10 ? `Hecho. Racha de ${dia.repaso.racha} ${dia.repaso.racha === 1 ? 'día' : 'días'}.` : 'Cinco minutos de objeciones.'}</span></span>
            <span className="whitespace-nowrap font-display text-3xl font-semibold tabular-nums">{Math.min(dia.repaso.hoy, 10)}<span className="text-base text-pizarra"> de 10</span></span>
          </Link>
        </div>
      </div>
    </div>
  );
}
