import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { resolverIncidenciaAction, suspensionAction } from './actions';

export const dynamic = 'force-dynamic';

type Lic = { id: string; nombre: string | null; codigo: string | null; estado: string; suspension_motivo: string | null; cuenta: boolean; cobro_listo: boolean;
  conducta: string | null; clientes: number; clientes_impago: number; pagado_30d: number; fallidos_30d: number; devueltos_30d: number; disputas_30d: number; cancelados_30d: number };
type Inc = { id: string; licenciado: string | null; tipo: string; gravedad: string; titulo: string; detalle: Record<string, unknown>; estado: string; nota: string | null; creado_en: string; resuelta_en: string | null };
type Ev = { licenciado: string | null; tipo: string; cliente: string | null; importe: number | null; en: string };
type Imp = { licenciado: string | null; cliente: string; desde: string; acceso: string };
type Vista = { licenciados: Lic[]; incidencias: Inc[]; eventos: Ev[]; impagos: Imp[] };

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5';
const eur = (c: number | null) => c == null ? '' : `${(c / 100).toFixed(2).replace('.', ',')} €`;
const fecha = (f: string) => new Date(f).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const TIPO: Record<string, string> = { pagado: 'Pagado', fallido: 'Cobro fallido', devuelto: 'Devolución', disputa: 'Disputa', cancelada: 'Cancelación', cuenta_parada: 'Cuenta parada', cuenta_activa: 'Cuenta activa', desconectada: 'Desconexión' };
const OK: Record<string, string> = { resuelta: 'Incidencia resuelta.', suspendida: 'Licencia suspendida. Sus clientes siguen con servicio.', reactivada: 'Licencia reactivada.' };

/**
 * Central → Vigilancia (0142 · Alex 10/12): quién paga y quién no en la cartera de cada licenciado, incidencias
 * (desconexión, disputas, cobros fuera de la Plataforma…) y suspensión o reactivación. Solo Dirección.
 * Solo se ven los cobros que crea la Plataforma (contrato de licencia, 6.7).
 */
export default async function Vigilancia({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirAdmin();
  const v = await comoCliente(jwt, async (c) => (await c.query<{ v: Vista }>('SELECT dk.admin_vigilancia(80) AS v')).rows[0].v).catch(() => null);
  if (!v) return <div className="mx-auto max-w-3xl p-6 lg:p-10"><p className="text-sm text-niebla">Vigilancia es solo para Dirección.</p></div>;
  const abiertas = v.incidencias.filter((x) => x.estado === 'abierta');
  const graves = abiertas.filter((x) => x.gravedad === 'grave').length;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Central · Licencias</p>
        <h1 className="font-display mt-2 text-3xl font-semibold md:text-4xl">Vigilancia</h1>
        <p className="mt-1 max-w-2xl text-sm text-niebla">Quién paga y quién no en la cartera de cada licenciado, y lo que hay que atender. Se actualiza al momento con los avisos de Stripe y cada día a las 06:00 con una comprobación completa. Solo se ven los cobros creados por la Plataforma.</p>
      </header>
      {sp.e && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{sp.e}</p>}
      {sp.ok && OK[sp.ok] && <p className="rounded-2xl bg-exito/10 p-3 text-sm ring-1 ring-exito/30">{OK[sp.ok]}</p>}

      <section className="grid gap-3 sm:grid-cols-4">
        {[['Incidencias abiertas', abiertas.length], ['Graves', graves], ['Clientes en impago', v.impagos.length], ['Licencias suspendidas', v.licenciados.filter((l) => l.estado === 'suspendida').length]].map(([t, n]) => (
          <div key={String(t)} className={tarjeta}><p className="text-xs font-semibold uppercase tracking-wider text-niebla">{t}</p><p className="font-display mt-1 text-3xl font-semibold">{n}</p></div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Incidencias</h2>
        {v.incidencias.length === 0 && <p className="text-sm text-niebla">Ninguna. Cuando ocurra algo (desconexión, disputa, cobro fuera de la Plataforma…) aparece aquí y te llega por correo.</p>}
        {v.incidencias.map((x) => (
          <div key={x.id} className={`${tarjeta} ${x.estado === 'abierta' ? (x.gravedad === 'grave' ? 'border-red-300' : 'border-oro/60') : 'opacity-70'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{x.gravedad === 'grave' ? '🔴' : '🟡'} {x.titulo} <span className="text-xs font-normal text-niebla">· {x.licenciado ?? '—'}{Number(x.detalle?.veces ?? 1) > 1 ? ` · ×${x.detalle.veces}` : ''}</span></p>
              <p className="text-xs text-pizarra">{fecha(x.creado_en)}{x.estado === 'resuelta' ? ' · resuelta' : ''}</p>
            </div>
            {Array.isArray(x.detalle?.clientes) && <p className="mt-2 text-sm">Clientes afectados: {(x.detalle.clientes as { nombre: string }[]).map((c) => c.nombre).join(', ') || 'ninguno'}</p>}
            {x.nota && <p className="mt-2 text-sm text-pizarra">Resolución: {x.nota}</p>}
            {x.estado === 'abierta' && (
              <form action={resolverIncidenciaAction} className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={x.id} />
                <input name="nota" required minLength={3} placeholder="Cómo se ha resuelto" className="min-w-[220px] flex-1 rounded-xl border border-linea px-3 py-2 text-sm" />
                <button className="rounded-full bg-carbon px-4 py-2 text-sm font-semibold text-white">Marcar resuelta</button>
              </form>
            )}
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Licenciados</h2>
        {v.licenciados.length === 0 && <p className="text-sm text-niebla">Todavía no hay licenciados.</p>}
        {v.licenciados.map((l) => (
          <div key={l.id} className={tarjeta}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{l.nombre ?? '—'} <span className="text-xs font-normal text-niebla">· {l.codigo} · licencia {l.estado}{l.suspension_motivo ? ` (${l.suspension_motivo})` : ''}</span></p>
              <p className="text-xs text-pizarra">{l.cuenta ? (l.cobro_listo ? 'Stripe activo' : 'Stripe sin poder cobrar') : 'Sin Stripe'} · {l.conducta ? `Compromisos ${l.conducta}` : 'Compromisos sin aceptar'}</p>
            </div>
            <p className="mt-2 text-sm">
              {l.clientes} clientes · <strong>{l.clientes_impago} en impago</strong> · últimos 30 días: {eur(l.pagado_30d)} cobrados, {l.fallidos_30d} fallidos, {l.devueltos_30d} devoluciones, {l.disputas_30d} disputas, {l.cancelados_30d} cancelaciones
            </p>
            <form action={suspensionAction} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="licencia" value={l.id} />
              <input type="hidden" name="accion" value={l.estado === 'suspendida' ? 'reactivar' : 'suspender'} />
              <input name="motivo" required minLength={3} placeholder={l.estado === 'suspendida' ? 'Por qué se reactiva' : 'Motivo (compromiso incumplido)'} className="min-w-[220px] flex-1 rounded-xl border border-linea px-3 py-2 text-sm" />
              <button className={`rounded-full px-4 py-2 text-sm font-semibold ${l.estado === 'suspendida' ? 'bg-carbon text-white' : 'text-red-700 ring-1 ring-red-300'}`}>{l.estado === 'suspendida' ? 'Reactivar licencia' : 'Suspender licencia'}</button>
            </form>
          </div>
        ))}
      </section>

      {v.impagos.length > 0 && (
        <section className={tarjeta}>
          <h2 className="font-display text-xl font-semibold">Clientes en impago</h2>
          <ul className="mt-3 space-y-1 text-sm">{v.impagos.map((x) => <li key={`${x.cliente}${x.desde}`}>{x.cliente} · de {x.licenciado ?? '—'} · desde {fecha(x.desde)} · acceso {x.acceso}</li>)}</ul>
        </section>
      )}

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Últimos movimientos</h2>
        {v.eventos.length === 0 ? <p className="mt-2 text-sm text-niebla">Sin movimientos todavía.</p> : (
          <ul className="mt-3 divide-y divide-linea text-sm">
            {v.eventos.map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span>{TIPO[x.tipo] ?? x.tipo} · {x.licenciado ?? '—'}{x.cliente ? ` · ${x.cliente}` : ''}</span><span className="text-pizarra">{eur(x.importe)} {fecha(x.en)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
