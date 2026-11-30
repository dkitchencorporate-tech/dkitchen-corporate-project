import { exigirAdmin } from '@/lib/guard-admin';
import { verAlianzas, ESTADOS_ALIANZA, ESTADOS_LOCAL, TIPOS_REGISTRO, type Alianza } from '@/lib/alianzas';
import { estadoAlianzaAction, registroAlianzaAction, localAlianzaAction, estadoLocalAction } from './actions';

export const dynamic = 'force-dynamic';

const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' });
const fechaCorta = (f: string) => dia.format(new Date(f.length === 10 ? `${f}T12:00:00` : f));
const OK: Record<string, string> = {
  estado: 'Estado guardado.', registro: 'Añadido al registro.', local: 'Local añadido.', estado_local: 'Local actualizado.',
};
const ERR: Record<string, string> = {
  base: 'No se pudo guardar. Inténtalo de nuevo.', resumen: 'Escribe un resumen.', direccion: 'Escribe la dirección o la zona del local.',
  enlace: 'El enlace debe empezar por http:// o https://',
};
const APPS: [string, string][] = [
  ['Wing Boss', 'https://wingboss.dkitchencorporate.es'],
  ['Seven Food Fries', 'https://sevenfood.dkitchencorporate.es'],
  ['Bokadipan', 'https://bokadipan.dkitchencorporate.es'],
];
const campo = 'mt-1 w-full rounded-xl border border-acero bg-white px-3.5 py-2.5 text-[15px] outline-none focus:border-tinta';

/** Central → Alianzas (0132): inversores y socios de proyecto, cerca de Prospección. Solo admins. */
export default async function Alianzas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const jwt = await exigirAdmin();
  const sp = await searchParams;
  const lista = await verAlianzas(jwt).catch(() => null);
  const activas = lista?.filter((a) => !['descartada', 'en_pausa'].includes(a.estado)).length ?? 0;
  const locales = lista?.reduce((s, a) => s + a.locales.filter((l) => l.estado !== 'descartado').length, 0) ?? 0;
  const cifras: [string, number][] = [['Alianzas activas', activas], ['Locales en estudio', locales], ['En total', lista?.length ?? 0]];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header className="relative overflow-hidden rounded-[28px] bg-noche p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-vino/50 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-oro">Central · Ventas</p>
        <h1 className="font-display relative mt-2 text-3xl font-semibold md:text-4xl">Alianzas</h1>
        <p className="relative mt-2 max-w-2xl text-sm text-white/70">Inversores y socios de proyecto: quien pone capital o local y DKitchen pone las marcas, las apps, los proveedores, el marketing y la operación. Cada alianza con su propuesta, sus locales candidatos y el registro de reuniones.</p>
        <dl className="relative mt-6 grid grid-cols-3 gap-3 text-center">
          {cifras.map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/[0.06] px-2 py-3 ring-1 ring-white/10">
              <dd className="font-display text-2xl font-semibold text-oro sm:text-3xl">{v}</dd>
              <dt className="mt-0.5 break-words text-[10px] uppercase tracking-[0.08em] text-white/60 sm:text-[11px] sm:tracking-[0.15em]">{k}</dt>
            </div>
          ))}
        </dl>
      </header>

      {sp.ok && <p className="rounded-2xl bg-exito/10 p-3 text-sm text-exito">{OK[sp.ok] ?? 'Guardado.'}</p>}
      {sp.e && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{ERR[sp.e] ?? ERR.base}</p>}
      {lista === null && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">No se pudieron cargar las alianzas.</p>}
      {lista?.length === 0 && <p className="rounded-2xl border border-linea bg-white p-5 text-sm text-niebla">Aún no hay alianzas. Agente DK las da de alta cuando hay una conversación seria con un inversor o socio.</p>}

      <ul className="space-y-4">{lista?.map((a) => <Ficha key={a.id} a={a} />)}</ul>
    </div>
  );
}

function Ficha({ a }: { a: Alianza }) {
  const vivos = a.locales.filter((l) => l.estado !== 'descartado').length;
  const listo = vivos >= a.locales_objetivo;
  const enlace = a.clave && a.tiene_propuesta ? `https://dkitchencorporate.es/alianza/${a.clave}` : null;
  return (
    <li id={`a-${a.id}`} className="scroll-mt-6 rounded-[24px] border border-linea bg-white">
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-display break-words text-2xl font-semibold">{a.nombre}</p>
            <p className="mt-1 text-sm text-niebla">{[a.contacto, a.zona].filter(Boolean).join(' · ')}</p>
          </div>
          <span className="rounded-full bg-vino px-3 py-1 text-xs font-semibold text-white">{ESTADOS_ALIANZA[a.estado]}</span>
        </div>
        {a.perfil && <p className="text-sm leading-relaxed">{a.perfil}</p>}
        {a.siguiente_paso && (
          <div className="rounded-2xl border-l-[3px] border-oro bg-papel px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vino">Siguiente paso</p>
            <p className="mt-1 text-sm leading-relaxed">{a.siguiente_paso}</p>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-papel p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vino">Propuesta</p>
            {enlace ? (
              <>
                <a href={enlace} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-sm font-semibold text-vino underline">{enlace}</a>
                <p className="mt-1 text-xs text-niebla">{a.propuesta_activa ? 'Activa: la ve quien tenga el enlace. No sale en buscadores.' : 'Desactivada: el enlace da «No encontrado».'}</p>
              </>
            ) : <p className="mt-1 text-sm text-niebla">Sin propuesta todavía.</p>}
          </div>
          <div className="rounded-2xl bg-papel p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vino">Apps de las marcas</p>
            <ul className="mt-1 space-y-1 text-sm">{APPS.map(([n, u]) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="font-medium text-vino underline">{n}</a></li>)}</ul>
          </div>
        </div>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vino">Locales candidatos</p>
            <p className={`text-sm font-semibold ${listo ? 'text-exito' : 'text-niebla'}`}>{vivos} de {a.locales_objetivo}{listo ? ' · listo para la reunión presencial' : ''}</p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-papel"><div className="h-full rounded-full bg-oro" style={{ width: `${Math.min(100, (vivos / a.locales_objetivo) * 100)}%` }} /></div>
          {a.locales.length > 0 && (
            <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
              {a.locales.map((l) => (
                <li key={l.id} className={`flex flex-wrap items-center gap-3 p-3 text-sm ${l.estado === 'descartado' ? 'opacity-50' : ''}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{l.direccion}</span>
                    <span className="block text-xs text-niebla">{[l.zona, l.alquiler != null ? `${l.alquiler} €/mes` : null, l.nota].filter(Boolean).join(' · ')}</span>
                    {l.enlace && <a href={l.enlace} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-vino underline">Ver anuncio</a>}
                  </span>
                  <form action={estadoLocalAction} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="local" value={l.id} />
                    <select name="estado" defaultValue={l.estado} className="rounded-xl border border-acero bg-white px-2 py-1.5 text-sm">
                      {Object.entries(ESTADOS_LOCAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <button className="rounded-full border border-acero px-3 py-1.5 text-xs font-medium">Guardar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-vino">Añadir local</summary>
            <form action={localAlianzaAction} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={a.id} />
              <label className="block text-sm sm:col-span-2">Dirección o descripción<input name="direccion" required minLength={3} maxLength={300} className={campo} /></label>
              <label className="block text-sm">Zona<input name="zona" maxLength={120} placeholder="Getafe" className={campo} /></label>
              <label className="block text-sm">Alquiler (€/mes)<input name="alquiler" inputMode="numeric" pattern="[0-9]*" maxLength={6} className={campo} /></label>
              <label className="block text-sm sm:col-span-2">Enlace al anuncio (opcional)<input name="enlace" maxLength={500} inputMode="url" className={campo} /></label>
              <label className="block text-sm sm:col-span-2">Nota (opcional)<textarea name="nota" maxLength={1000} rows={2} className={campo} /></label>
              <div className="sm:col-span-2"><button className="rounded-full bg-vino px-5 py-2.5 text-sm font-semibold text-white">Añadir local</button></div>
            </form>
          </details>
        </section>

        <section>
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vino">Registro</p>
          <ol className="mt-2 space-y-3">
            {a.registro.map((r) => (
              <li key={r.id} className="border-l-2 border-linea pl-3">
                <p className="text-xs text-niebla">{fechaCorta(r.fecha)} · {TIPOS_REGISTRO[r.tipo]}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed">{r.resumen}</p>
              </li>
            ))}
          </ol>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-vino">Añadir al registro</summary>
            <form action={registroAlianzaAction} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={a.id} />
              <label className="block text-sm">Tipo
                <select name="tipo" defaultValue="nota" className={campo}>{Object.entries(TIPOS_REGISTRO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <label className="block text-sm">Fecha<input type="date" name="fecha" className={campo} /></label>
              <label className="block text-sm sm:col-span-2">Resumen<textarea name="resumen" required maxLength={4000} rows={3} className={campo} /></label>
              <div className="sm:col-span-2"><button className="rounded-full bg-vino px-5 py-2.5 text-sm font-semibold text-white">Guardar</button></div>
            </form>
          </details>
        </section>

        <form action={estadoAlianzaAction} className="grid gap-3 border-t border-linea pt-4 sm:grid-cols-[200px_1fr_auto] sm:items-end">
          <input type="hidden" name="id" value={a.id} />
          <label className="block text-sm">Estado
            <select name="estado" defaultValue={a.estado} className={campo}>{Object.entries(ESTADOS_ALIANZA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="block text-sm">Siguiente paso<input name="siguiente" maxLength={600} defaultValue={a.siguiente_paso ?? ''} className={campo} /></label>
          <button className="rounded-full border border-acero px-4 py-2.5 text-sm font-medium">Guardar</button>
        </form>
        <p className="text-xs text-ceniza">En Central desde el {dia.format(new Date(a.creado_en))}{a.cambiado_en ? ` · último cambio el ${dia.format(new Date(a.cambiado_en))}` : ''}</p>
      </div>
    </li>
  );
}
