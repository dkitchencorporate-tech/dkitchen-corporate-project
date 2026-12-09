import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { responderPasarelaAction, certificarPruebaAction } from './actions';
import type { RutaLicencia } from '@/lib/licencia-cobro';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Licenciados · Central', robots: { index: false, follow: false } };

type Cobro = { factura: string; producto: string; cliente: string | null; base_centimos: number; total_centimos: number; pagado_en: string };
type Lic = {
  id: string; nombre: string; codigo: string; email: string; plan: 'vitalicia' | 'pro'; estado: string; pagado_en: string; garantia_hasta: string;
  stripe_cuenta: string | null; cobro_listo: boolean; tarjeta_lista: boolean; prueba_cobro_en: string | null; locales: number; mes_base: number;
  cobros: Cobro[];
  pasarelas: { id: string; pasarela: string; detalle: string; estado: string; respuesta: string | null; creado_en: string }[];
  liquidaciones: { periodo: string; base: number; tarifa: number; estado: string; factura: string | null; error: string | null }[];
};

const eur = (c: number) => (Number(c) / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const dia = (s: string) => new Date(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' });
const PASARELA: Record<string, string> = { sumup: 'SumUp', revolut: 'Revolut Business', kungfupay: 'KungfuPay', otra: 'Otra' };

/**
 * Licenciados (0136, zona privada de Dirección): su licencia, su pasarela, la prueba de 1 €, cada cobro que
 * entra en su Stripe AL MOMENTO (control: solo cuentan los que creó la Plataforma), sus liquidaciones
 * mensuales y las solicitudes de otra pasarela.
 */
export default async function Licenciados({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirAdmin();
  let lista: Lic[] | null = null;
  const rutas = await comoCliente(jwt, async (c) => (await c.query<{ v: Record<string, RutaLicencia> }>('SELECT dk.admin_licencias_ruta() AS v')).rows[0]?.v ?? {}).catch(() => ({} as Record<string, RutaLicencia>));
  try { lista = await comoCliente(jwt, async (c) => (await c.query<{ v: Lic[] }>('SELECT dk.admin_licencias() AS v')).rows[0]?.v ?? []); }
  catch (e) { console.error('Licenciados: no se pudieron leer', e); }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Privado · Agencia DKitchen</p>
        <h1 className="mt-1 text-2xl font-bold">Licenciados</h1>
        <p className="mt-1 max-w-3xl text-sm text-pizarra">Cada licenciado cobra en su propio Stripe. Aquí ves al momento lo que cobra (solo los cobros que creó la Plataforma: una factura hecha a mano en su Stripe no da altas ni cuenta) y, del 1 al 5 de cada mes, su liquidación de la tarifa de uso.</p>
      </div>
      {sp.e && <p className="rounded-2xl bg-vino/10 px-4 py-3 text-sm text-vino">No se pudo guardar. Inténtalo de nuevo.</p>}
      {sp.ok && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Respuesta guardada y enviada al licenciado.</p>}
      {lista === null && <p className="rounded-2xl bg-vino/10 px-4 py-3 text-sm text-vino">Solo Dirección puede ver esta sección (o la base no responde).</p>}
      {lista?.length === 0 && <p className="text-sm text-pizarra">Aún no hay licenciados.</p>}
      {lista?.map((l) => (
        <section key={l.id} className="rounded-[22px] border border-linea bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-bold">{l.nombre} <span className="font-mono text-sm text-pizarra">· {l.codigo}</span></p>
              <p className="text-sm text-pizarra">{l.email} · licencia {l.plan === 'pro' ? 'mensual Pro' : 'vitalicia'} · {l.estado} · desde {dia(l.pagado_en)} · garantía hasta {dia(l.garantia_hasta)}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className={`rounded-full px-3 py-1 ${l.cobro_listo ? 'bg-emerald-50 text-emerald-800' : 'bg-oro/15 text-carbon'}`}>Stripe: {l.cobro_listo ? 'activo' : l.stripe_cuenta ? 'a medias' : 'sin conectar'}</span>
              <span className={`rounded-full px-3 py-1 ${l.prueba_cobro_en ? 'bg-emerald-50 text-emerald-800' : 'bg-papel text-carbon'}`}>Prueba 1 €: {l.prueba_cobro_en ? dia(l.prueba_cobro_en) : 'pendiente'}</span>
              <span className={`rounded-full px-3 py-1 ${l.tarjeta_lista ? 'bg-emerald-50 text-emerald-800' : 'bg-vino/10 text-vino'}`}>Tarjeta tarifa: {l.tarjeta_lista ? 'sí' : 'no'}</span>
              <span className={`rounded-full px-3 py-1 ${rutas[l.id]?.fiscal ? 'bg-emerald-50 text-emerald-800' : 'bg-vino/10 text-vino'}`}>Datos fiscales: {rutas[l.id]?.fiscal ? 'sí' : 'no'}</span>
              <span className="rounded-full bg-papel px-3 py-1">{l.locales} local(es)</span>
              <span className={`rounded-full px-3 py-1 ${rutas[l.id]?.habilitada ? 'bg-emerald-50 text-emerald-800' : 'bg-vino/10 text-vino'}`}>{rutas[l.id]?.habilitada ? 'Puede vender' : 'Sin habilitar'}</span>
            </div>
          </div>
          {rutas[l.id] && (
            <div className="mt-3 rounded-2xl bg-papel p-3 text-xs text-pizarra">
              <p><strong className="text-carbon">Academia:</strong> {rutas[l.id].lecciones}/8 lecciones · {rutas[l.id].tests}/3 tests · {rutas[l.id].escenarios}/8 escenarios · {Math.min(rutas[l.id].repaso.completos, 3)}/3 días de Entrenador (racha {rutas[l.id].repaso.racha}) · certificado: {rutas[l.id].certificada_en ? `${dia(rutas[l.id].certificada_en!)}${rutas[l.id].certificada_por === 'direccion' ? ' (a mano, prueba)' : ''}` : 'no'}</p>
              {!rutas[l.id].certificada_en && (
                <form action={certificarPruebaAction} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="motivo" required minLength={5} placeholder="Solo licencias de prueba: motivo" className="min-w-[220px] flex-1 rounded-xl border border-linea bg-white px-3 py-2" />
                  <button className="rounded-full bg-tinta px-4 py-2 font-semibold text-white">Certificar a mano</button>
                </form>
              )}
            </div>
          )}
          {l.stripe_cuenta && <p className="mt-2 text-xs text-pizarra">Cuenta Stripe: <span className="font-mono">{l.stripe_cuenta}</span> · cobrado este mes (sin IVA): <strong>{eur(l.mes_base)}</strong></p>}

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold">Cobros al momento</p>
              {l.cobros.length === 0 ? <p className="mt-1 text-sm text-pizarra">Ninguno todavía.</p> : (
                <ul className="mt-1 divide-y divide-linea text-sm">
                  {l.cobros.map((c) => (
                    <li key={c.factura} className="flex flex-wrap justify-between gap-2 py-1.5">
                      <span>{dia(c.pagado_en)} · {c.producto}{c.cliente ? ` · ${c.cliente}` : ''}</span>
                      <span className="text-pizarra">{eur(c.base_centimos)} sin IVA · {eur(c.total_centimos)} total</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold">Liquidaciones de la tarifa de uso</p>
              {l.liquidaciones.length === 0 ? <p className="mt-1 text-sm text-pizarra">Ninguna todavía (cron del 1 al 5 de cada mes).</p> : (
                <ul className="mt-1 divide-y divide-linea text-sm">
                  {l.liquidaciones.map((q) => (
                    <li key={q.periodo} className="flex flex-wrap justify-between gap-2 py-1.5">
                      <span>{q.periodo.slice(0, 7)} · {eur(q.base)} cobrado</span>
                      <span className={q.estado === 'impagada' || q.estado === 'error' ? 'text-vino' : 'text-pizarra'}>tarifa {eur(q.tarifa)} + IVA · {q.estado}{q.error ? ` · ${q.error}` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {l.pasarelas.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold">Solicitudes de otra pasarela</p>
              <ul className="mt-1 space-y-3 text-sm">
                {l.pasarelas.map((p) => (
                  <li key={p.id} className="rounded-2xl bg-crema p-3">
                    <p><strong>{PASARELA[p.pasarela] ?? p.pasarela}</strong> · {dia(p.creado_en)} · {p.estado}{p.detalle ? ` · «${p.detalle}»` : ''}</p>
                    {p.respuesta && <p className="mt-1 text-pizarra">Respuesta: {p.respuesta}</p>}
                    {p.estado === 'pendiente' && (
                      <form action={responderPasarelaAction} className="mt-2 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <input name="respuesta" maxLength={600} placeholder="Respuesta para el licenciado (condiciones, pasos…)" className="min-w-[240px] flex-1 rounded-xl border border-linea px-3 py-2 text-sm" />
                        <button name="estado" value="aprobada" className="rounded-full bg-carbon px-4 py-2 text-sm font-semibold text-white">Aprobar</button>
                        <button name="estado" value="rechazada" className="rounded-full px-4 py-2 text-sm font-semibold text-vino ring-1 ring-vino/40">No aprobar</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
