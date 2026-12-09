import Link from 'next/link';
import { estadoTareaAction, guardarTareaAction } from '@/app/socio/agencia-actions';
import { TIPOS_TAREA, type Tarea, type TipoTarea } from '@/lib/agencia';

/** Piezas de tareas de Mi Agencia (0140). Formularios de servidor: funcionan sin JavaScript. */

const campo = 'mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm outline-none focus:border-tinta';
const fechaCorta = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const PRIORIDAD: Record<number, string> = { 1: 'Alta', 2: 'Normal', 3: 'Baja' };

function Boton({ id, accion, volver, children, clase }: { id: string; accion: string; volver: string; children: React.ReactNode; clase: string }) {
  return (
    <form action={estadoTareaAction}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="accion" value={accion} /><input type="hidden" name="volver" value={volver} />
      <button className={clase}>{children}</button>
    </form>
  );
}

export function TareaFila({ t, volver, hoy }: { t: Tarea; volver: string; hoy: string }) {
  const hecha = !!t.hecha_en;
  const vencida = !hecha && !!t.fecha && t.fecha < hoy;
  return (
    <li className={`flex flex-wrap items-start gap-3 py-3 ${hecha ? 'opacity-60' : ''}`}>
      <Boton id={t.id} accion={hecha ? 'abrir' : 'hecha'} volver={volver}
        clase={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${hecha ? 'border-exito bg-exito text-white' : 'border-acero text-transparent hover:border-tinta'}`}>
        <span aria-label={hecha ? 'Volver a abrir' : 'Marcar como hecha'}>✓</span>
      </Boton>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${hecha ? 'line-through' : ''}`}>{t.titulo}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-pizarra">
          <span>{TIPOS_TAREA[t.tipo] ?? t.tipo}</span>
          {t.fecha && <span className={vencida ? 'font-semibold text-vino' : ''}>{vencida ? 'Vencida · ' : ''}{fechaCorta(t.fecha)}{t.hora ? ` · ${t.hora.slice(0, 5)}` : ''}</span>}
          {!t.fecha && <span>Sin fecha</span>}
          {t.prioridad === 1 && <span className="font-semibold text-vino">Prioridad alta</span>}
          {t.negocio && t.prospecto && <Link href={`/socio/prospeccion/${t.prospecto}`} className="font-semibold text-tinta underline">{t.negocio}</Link>}
        </p>
        {t.detalle && <p className="mt-1 whitespace-pre-line text-xs text-pizarra">{t.detalle}</p>}
      </div>
      {!hecha && (
        <div className="flex gap-1">
          {t.fecha !== null && t.fecha <= hoy && <Boton id={t.id} accion="manana" volver={volver} clase="rounded-full bg-papel px-3 py-1.5 text-xs font-semibold">Mañana</Boton>}
          <Boton id={t.id} accion="borrar" volver={volver} clase="rounded-full px-3 py-1.5 text-xs font-semibold text-pizarra hover:bg-papel">Borrar</Boton>
        </div>
      )}
    </li>
  );
}

export function NuevaTarea({ volver, hoy, fecha, prospectos, compacta = false }: {
  volver: string; hoy: string; fecha?: string; prospectos?: { id: string; nombre: string }[]; compacta?: boolean;
}) {
  return (
    <form action={guardarTareaAction} className="grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="volver" value={volver} />
      <label className="text-sm font-medium sm:col-span-6">Qué tienes que hacer
        <input name="titulo" required minLength={2} maxLength={140} placeholder="Ej.: llevar la demo impresa a La Taberna" className={campo} />
      </label>
      <label className="text-sm font-medium sm:col-span-2">Tipo
        <select name="tipo" defaultValue="tarea" className={campo}>
          {(Object.keys(TIPOS_TAREA) as TipoTarea[]).map((k) => <option key={k} value={k}>{TIPOS_TAREA[k]}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">Día
        <input type="date" name="fecha" defaultValue={fecha ?? hoy} className={campo} />
      </label>
      <label className="text-sm font-medium sm:col-span-2">Hora (opcional)
        <input type="time" name="hora" className={campo} />
      </label>
      {!compacta && (
        <>
          <label className="text-sm font-medium sm:col-span-2">Prioridad
            <select name="prioridad" defaultValue="2" className={campo}>
              {[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORIDAD[p]}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-4">Negocio (opcional)
            <select name="prospecto" defaultValue="" className={campo}>
              <option value="">Ninguno</option>
              {(prospectos ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-6">Notas (opcional)
            <textarea name="detalle" maxLength={1000} rows={2} className={campo} />
          </label>
        </>
      )}
      <div className="sm:col-span-6"><button className="rounded-full bg-carbon px-5 py-3 text-sm font-semibold text-white">Añadir tarea</button></div>
    </form>
  );
}

export function Avisos({ e, ok, textoOk }: { e?: string; ok?: string; textoOk?: string }) {
  if (e) return <p role="alert" className="rounded-2xl bg-vino/10 px-4 py-3 text-sm font-medium text-vino">{e.slice(0, 200)}.</p>;
  if (ok && textoOk) return <p role="status" className="rounded-2xl bg-exito/15 px-4 py-3 text-sm font-medium text-tinta">{textoOk}</p>;
  return null;
}
