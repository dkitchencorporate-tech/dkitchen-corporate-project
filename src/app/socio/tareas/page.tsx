import { exigirSocio } from '@/lib/guard-admin';
import { hoyMadrid, misProspectosParaTareas, misTareas, type Tarea } from '@/lib/agencia';
import { Avisos, NuevaTarea, TareaFila } from '@/components/socio/Tareas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tareas · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5 sm:p-6';

/** Tareas del licenciado (0140): vencidas, hoy, próximas, sin fecha y hechas en los últimos 14 días. Solo las suyas. */
export default async function Tareas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  const hoy = hoyMadrid();
  const [tareas, prospectos] = await Promise.all([misTareas(jwt).catch(() => null), misProspectosParaTareas(jwt)]);
  const abiertas = (tareas ?? []).filter((t) => !t.hecha_en);
  const grupos: [string, Tarea[]][] = [
    ['Vencidas', abiertas.filter((t) => t.fecha && t.fecha < hoy)],
    ['Hoy', abiertas.filter((t) => t.fecha === hoy)],
    ['Próximas', abiertas.filter((t) => t.fecha && t.fecha > hoy)],
    ['Sin fecha', abiertas.filter((t) => !t.fecha)],
    ['Hechas (últimos 14 días)', (tareas ?? []).filter((t) => t.hecha_en)],
  ];
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Mi Agencia · Tareas</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">Tus tareas</h1>
        <p className="mt-1 max-w-2xl text-sm text-pizarra">Todo lo que no es una visita de la ruta: llevar una demo, llamar a un proveedor, preparar una reunión. Solo las ves tú.</p>
      </header>
      <Avisos e={sp.e} ok={sp.ok} textoOk="Tarea guardada." />
      {!tareas && <p className="text-sm text-vino">No se pudieron cargar tus tareas. Recarga la página.</p>}

      <section className={tarjeta}>
        <p className="text-sm font-semibold">Nueva tarea</p>
        <div className="mt-3"><NuevaTarea volver="/socio/tareas" hoy={hoy} prospectos={prospectos} /></div>
      </section>

      {grupos.map(([nombre, lista]) => lista.length > 0 && (
        <section key={nombre} className={tarjeta}>
          <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${nombre === 'Vencidas' ? 'text-vino' : 'text-pizarra'}`}>{nombre} · {lista.length}</p>
          <ul className="mt-1 divide-y divide-linea">{lista.map((t) => <TareaFila key={t.id} t={t} volver="/socio/tareas" hoy={hoy} />)}</ul>
        </section>
      ))}
      {tareas && tareas.length === 0 && <p className="text-sm text-pizarra">Aún no tienes tareas. Añade la primera arriba.</p>}
    </div>
  );
}
