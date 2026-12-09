import Link from 'next/link';
import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';

export const dynamic = 'force-dynamic';

type Agencia = {
  id: string; nombre: string | null; email: string; estado: string; fiscal: boolean;
  dia: { hoy: string; plan: { visitas: number; contactos: number; propio: boolean }; semana: { visitas: number; contactos: number; altas: number }; tickets: number; repaso: { completos: number; racha: number; hoy: number } };
  tareas_abiertas: number; tareas_vencidas: number; seguimientos_vencidos: number; ultimo_acceso: string | null;
};

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5';
const cuando = (f: string | null) => {
  if (!f) return 'Nunca';
  const dias = Math.floor((Date.now() - Date.parse(f)) / 86_400_000);
  return dias <= 0 ? 'Hoy' : dias === 1 ? 'Ayer' : `Hace ${dias} días`;
};

/**
 * Central → Agencias (0140): DKitchen ve el trabajo de todos los licenciados (multitenant) sin entrar en su Mi Agencia.
 * Semana frente a su objetivo, pendientes atrasados, tickets de sus clientes y último acceso. Solo Dirección.
 */
export default async function Agencias() {
  const jwt = await exigirAdmin();
  const lista = await comoCliente(jwt, async (c) => (await c.query<{ v: Agencia[] }>('SELECT dk.admin_agencias() AS v')).rows[0].v).catch(() => null);
  if (!lista) return <div className="mx-auto max-w-3xl p-6 lg:p-10"><p className="text-sm text-niebla">Agencias es solo para Dirección.</p></div>;
  const activas = lista.filter((a) => a.estado === 'activa');
  const sinEntrar = activas.filter((a) => !a.ultimo_acceso || Date.now() - Date.parse(a.ultimo_acceso) > 7 * 86_400_000).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Central · Licencias</p>
        <h1 className="font-display mt-2 text-3xl font-semibold md:text-4xl">Agencias</h1>
        <p className="mt-1 max-w-2xl text-sm text-niebla">Cómo trabaja cada licenciado en su Mi Agencia. Ellos solo ven lo suyo; aquí se ve el conjunto. Para habilitar, certificar o ver su cobro, ve a <Link href="/admin-dkitchen/licenciados" className="font-semibold text-vino underline">Licenciados</Link>.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        {[['Activas', activas.length], ['Visitas esta semana', activas.reduce((s, a) => s + Number(a.dia.semana.visitas), 0)], ['Altas esta semana', activas.reduce((s, a) => s + Number(a.dia.semana.altas), 0)], ['Sin entrar en 7 días', sinEntrar]].map(([t, n]) => (
          <div key={String(t)} className={tarjeta}><p className="text-xs font-semibold uppercase tracking-wider text-niebla">{t}</p><p className="font-display mt-1 text-3xl font-semibold">{n}</p></div>
        ))}
      </section>

      {lista.length === 0 && <p className="text-sm text-niebla">Todavía no hay licenciados.</p>}
      <ul className="space-y-3">
        {lista.map((a) => {
          const d = a.dia;
          const alertas = [
            a.estado !== 'activa' && `Licencia ${a.estado}`,
            !a.fiscal && 'Sin datos fiscales',
            a.tareas_vencidas > 0 && `${a.tareas_vencidas} tareas vencidas`,
            a.seguimientos_vencidos > 0 && `${a.seguimientos_vencidos} seguimientos atrasados`,
            d.tickets > 0 && `${d.tickets} tickets de clientes sin responder`,
          ].filter(Boolean) as string[];
          return (
            <li key={a.id} className={tarjeta}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{a.nombre || a.email} <span className="text-xs font-normal text-niebla">· {a.email}</span></p>
                <p className="text-xs text-pizarra">Último acceso: {cuando(a.ultimo_acceso)}</p>
              </div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
                <p>Visitas <strong>{d.semana.visitas}</strong>/{d.plan.visitas}</p>
                <p>Contactos <strong>{d.semana.contactos}</strong>/{d.plan.contactos}</p>
                <p>Altas <strong>{d.semana.altas}</strong></p>
                <p>Tareas abiertas <strong>{a.tareas_abiertas}</strong> · Entrenador racha {d.repaso.racha}</p>
              </div>
              {!d.plan.propio && <p className="mt-1 text-xs text-niebla">Objetivo sugerido (aún no ha fijado el suyo).</p>}
              {alertas.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{alertas.map((t) => <span key={t} className="rounded-full bg-vino/10 px-3 py-1 text-xs font-semibold text-vino">{t}</span>)}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
