import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { exigirAdmin } from '@/lib/guard-admin';
import { verPrivado, SECCIONES, ESTADOS_TAREA, QUIEN, type EntradaPrivada } from '@/lib/privado';
import { nuevaPrivadaAction, estadoPrivadaAction } from './actions';

export const dynamic = 'force-dynamic';

const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' });
const fecha = (f: string) => dia.format(new Date(f.length === 10 ? `${f}T12:00:00` : f));
const OK: Record<string, string> = { nueva: 'Guardado en la zona privada.', estado: 'Tarea actualizada.' };
const ERR: Record<string, string> = { base: 'No se pudo guardar. Inténtalo de nuevo.', titulo: 'Escribe un título.' };
const campo = 'mt-1 w-full rounded-xl border border-acero bg-white px-3.5 py-2.5 text-[15px] outline-none focus:border-tinta';
const md = 'max-w-none text-[15px] leading-relaxed [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-2 [&_strong]:text-noche [&_table]:mt-3 [&_table]:w-full [&_td]:border [&_td]:border-acero [&_td]:p-2 [&_th]:border [&_th]:border-acero [&_th]:p-2 [&_th]:text-left [&_ul]:mt-2';

function Nueva({ seccion, texto }: { seccion: 'decision' | 'correccion' | 'tarea'; texto: string }) {
  return (
    <details className="mt-4 rounded-2xl border border-acero bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-vino">{texto}</summary>
      <form action={nuevaPrivadaAction} className="mt-3 space-y-3">
        <input type="hidden" name="seccion" value={seccion} />
        <label className="block text-sm font-medium">Título<input name="titulo" required maxLength={300} className={campo} /></label>
        <label className="block text-sm font-medium">Detalle<textarea name="contenido" rows={4} maxLength={8000} className={campo} /></label>
        <button className="rounded-full bg-noche px-5 py-2.5 text-sm font-semibold text-white">Guardar</button>
      </form>
    </details>
  );
}

function Lista({ items, tareas }: { items: EntradaPrivada[]; tareas?: boolean }) {
  if (!items.length) return <p className="mt-3 text-sm text-carbon/60">Todavía no hay nada aquí.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {items.map((e) => (
        <li key={e.id} className={`rounded-2xl border p-4 ${e.estado === 'sustituida' || e.estado === 'hecha' ? 'border-acero/60 bg-white/50 opacity-70' : 'border-acero bg-white'}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{e.titulo}</p>
            <p className="text-xs text-carbon/60">{fecha(e.fecha)} · {QUIEN[e.quien]}{e.estado === 'sustituida' ? ' · sustituida' : ''}</p>
          </div>
          {e.contenido ? <div className={`mt-1 ${md}`}><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>{e.contenido}</ReactMarkdown></div> : null}
          {tareas ? (
            <form action={estadoPrivadaAction} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={e.id} />
              <select name="estado" defaultValue={e.estado} className="rounded-full border border-acero bg-white px-3 py-1.5 text-sm">
                {Object.entries(ESTADOS_TAREA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="rounded-full border border-noche px-4 py-1.5 text-sm font-semibold">Cambiar</button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Central → Privado (0133): memoria de trabajo de Dirección. Solo Dirección; no se transfiere al vender. */
export default async function Privado({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const jwt = await exigirAdmin();
  const sp = await searchParams;
  const todo = await verPrivado(jwt).catch(() => null);
  const de = (s: string) => (todo ?? []).filter((e) => e.seccion === s);
  const brujula = de('brujula').filter((e) => e.estado === 'vigente');
  const tareas = de('tarea').sort((a, b) => Number(a.estado === 'hecha') - Number(b.estado === 'hecha'));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header className="relative overflow-hidden rounded-[28px] bg-noche p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-vino/50 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-oro">Central · Privado · no se transfiere</p>
        <h1 className="font-display relative mt-2 text-3xl font-semibold md:text-4xl">Zona privada de Dirección</h1>
        <p className="relative mt-2 max-w-2xl text-sm text-white/70">La memoria de trabajo de Alex con el Agente DK: el rumbo vigente, cada decisión y corrección, las tareas del giro, la bitácora de avances y los documentos privados. Solo la ve Dirección y no viaja con ninguna venta de DKitchen.</p>
        <nav className="relative mt-5 flex flex-wrap gap-2">
          {SECCIONES.map(([k, n]) => <a key={k} href={`#${k}`} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm hover:bg-white/20">{n} <span className="text-white/50">{de(k).length}</span></a>)}
        </nav>
      </header>

      {sp.ok && OK[sp.ok] ? <p className="rounded-2xl bg-white p-4 text-sm font-medium text-tinta">{OK[sp.ok]}</p> : null}
      {sp.e && ERR[sp.e] ? <p className="rounded-2xl bg-vino/10 p-4 text-sm font-medium text-vino">{ERR[sp.e]}</p> : null}
      {todo === null ? <p className="rounded-2xl bg-vino/10 p-4 text-sm font-medium text-vino">Esta zona es solo para Dirección.</p> : null}

      {todo !== null && SECCIONES.map(([k, n, d]) => (
        <section key={k} id={k} className="scroll-mt-24 rounded-[28px] bg-white/60 p-5 sm:p-7">
          <h2 className="font-display text-2xl font-semibold">{n}</h2>
          <p className="mt-1 text-sm text-carbon/70">{d}</p>
          {k === 'brujula' ? (
            brujula.length ? brujula.map((e) => (
              <article key={e.id} className="mt-4 rounded-2xl border border-acero bg-white p-5">
                <p className="text-xs text-carbon/60">Actualizada el {fecha(e.cambiado_en ?? e.fecha)}</p>
                <div className={md}><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>{e.contenido ?? ''}</ReactMarkdown></div>
              </article>
            )) : <p className="mt-3 text-sm text-carbon/60">Sin brújula todavía.</p>
          ) : k === 'documento' ? (
            <ul className="mt-3 divide-y divide-acero rounded-2xl border border-acero bg-white">
              {de('documento').map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4">
                  <Link href={`/admin-dkitchen/privado/ver?id=${e.id}`} className="font-medium text-vino">{e.titulo}</Link>
                  <span className="text-xs text-carbon/60">{fecha(e.fecha)}{e.estado === 'sustituida' ? ' · sustituido' : ''}</span>
                </li>
              ))}
              {!de('documento').length ? <li className="p-4 text-sm text-carbon/60">Sin documentos todavía.</li> : null}
            </ul>
          ) : k === 'tarea' ? (
            <><Lista items={tareas} tareas /><Nueva seccion="tarea" texto="+ Añadir tarea privada" /></>
          ) : k === 'bitacora' ? (
            <Lista items={de('bitacora').slice(0, 40)} />
          ) : (
            <><Lista items={de(k)} /><Nueva seccion={k as 'decision' | 'correccion'} texto={k === 'decision' ? '+ Añadir decisión' : '+ Añadir corrección'} /></>
          )}
        </section>
      ))}
    </div>
  );
}
