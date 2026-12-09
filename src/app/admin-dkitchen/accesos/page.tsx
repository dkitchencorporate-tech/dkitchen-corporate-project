import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { NOMBRE_PUERTA, ENTRADA_COMPLETA, type Puerta } from '@/lib/puertas';

export const dynamic = 'force-dynamic';

type Ultimo = { creado_en: string; puerta: Puerta; resultado: 'ok' | 'fallo' | 'puerta' | 'bloqueo'; dispositivo: string | null; nombre: string | null; email: string | null; suya: Puerta | null; nuevo_dispositivo: boolean };
type Dia = { dia: string; central: number; agencia: number; admin: number; fallidos: number };
type Accesos = { ultimos: Ultimo[]; por_dia: Dia[]; avisos: { puerta_equivocada_7d: number; fallidos_24h: number; correos_atacados_24h: number; central_dispositivo_nuevo_7d: number } };

const hora = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const RESULTADO: Record<Ultimo['resultado'], [string, string]> = {
  ok: ['Entró', 'bg-emerald-50 text-emerald-800'],
  fallo: ['Contraseña mal', 'bg-amber-50 text-amber-800'],
  puerta: ['Puerta equivocada', 'bg-orange-50 text-orange-800'],
  bloqueo: ['Frenado', 'bg-red-50 text-red-800'],
};
const tarjeta = 'rounded-[22px] border border-linea bg-white p-5';

/**
 * Central → Accesos (0138, 09/12/2026 · decisión de Alex: cada puerta se mide y nada se mezcla).
 * Cada intento de entrar por Central, Mi Agencia o el Admin de los restaurantes, con avisos de lo raro.
 * Solo Dirección (dk.admin_accesos lo exige en la base). Correos e IP nunca se guardan en claro.
 */
export default async function Accesos() {
  const jwt = await exigirAdmin();
  const datos = await comoCliente(jwt, async (c) => (await c.query<{ v: Accesos }>('SELECT dk.admin_accesos(200) AS v')).rows[0].v).catch(() => null);
  if (!datos) {
    return <div className="mx-auto max-w-3xl p-6 lg:p-10"><p className="text-sm text-niebla">Accesos es solo para Dirección.</p></div>;
  }
  const a = datos.avisos;
  const avisos = [
    a.central_dispositivo_nuevo_7d > 0 && `${a.central_dispositivo_nuevo_7d} ${a.central_dispositivo_nuevo_7d === 1 ? 'entrada' : 'entradas'} en Central desde un dispositivo o red nuevos en 7 días. Si no reconoces alguna, cambia la contraseña de esa cuenta.`,
    a.correos_atacados_24h > 0 && `${a.correos_atacados_24h} ${a.correos_atacados_24h === 1 ? 'cuenta ha recibido' : 'cuentas han recibido'} 5 o más intentos fallidos en 24 h. El freno ya actúa; vigila si se repite.`,
    a.fallidos_24h >= 10 && `${a.fallidos_24h} intentos fallidos en 24 h entre todas las puertas.`,
    a.puerta_equivocada_7d > 0 && `${a.puerta_equivocada_7d} ${a.puerta_equivocada_7d === 1 ? 'vez alguien ha intentado' : 'veces se ha intentado'} entrar por una puerta que no era la suya (7 días). Se le rechazó y se le indicó la suya.`,
  ].filter(Boolean) as string[];
  const total = (p: 'central' | 'agencia' | 'admin') => datos.por_dia.reduce((s, d) => s + Number(d[p]), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Central · Seguridad</p>
        <h1 className="font-display mt-2 text-3xl font-semibold md:text-4xl">Accesos</h1>
        <p className="mt-1 max-w-2xl text-sm text-niebla">Tres puertas que no se mezclan. Cada cuenta solo entra por la suya, y la sesión de una no vale en las otras.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {(['central', 'agencia', 'admin'] as const).map((p) => (
          <div key={p} className={tarjeta}>
            <p className="text-xs font-semibold uppercase tracking-wider text-niebla">{NOMBRE_PUERTA[p]}</p>
            <p className="font-display mt-1 text-3xl font-semibold">{total(p)}</p>
            <p className="text-xs text-niebla">entradas en 14 días</p>
            <p className="mt-2 truncate text-xs text-pizarra">{ENTRADA_COMPLETA[p].replace('https://', '')}</p>
          </div>
        ))}
      </section>

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Avisos</h2>
        {avisos.length
          ? <ul className="mt-3 space-y-2">{avisos.map((t) => <li key={t} className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t}</li>)}</ul>
          : <p className="mt-2 text-sm text-emerald-800">Nada raro. Sin dispositivos nuevos en Central, sin ataques a cuentas y sin cruces de puerta.</p>}
      </section>

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Últimos intentos</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-niebla">
              <tr><th className="py-2 pr-3">Cuándo</th><th className="py-2 pr-3">Puerta</th><th className="py-2 pr-3">Quién</th><th className="py-2 pr-3">Resultado</th><th className="py-2">Dispositivo</th></tr>
            </thead>
            <tbody>
              {datos.ultimos.length === 0 && <tr><td colSpan={5} className="py-4 text-niebla">Todavía no hay intentos registrados.</td></tr>}
              {datos.ultimos.map((u, i) => {
                const [txt, cls] = RESULTADO[u.resultado];
                return (
                  <tr key={i} className="border-t border-linea align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{hora.format(new Date(u.creado_en))}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{NOMBRE_PUERTA[u.puerta]}</td>
                    <td className="py-2 pr-3">{u.nombre || u.email || <span className="text-niebla">Sin identificar (no llegó a entrar)</span>}
                      {u.resultado === 'puerta' && u.suya && <span className="block text-xs text-niebla">Su puerta: {NOMBRE_PUERTA[u.suya]}</span>}</td>
                    <td className="py-2 pr-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{txt}</span>
                      {u.nuevo_dispositivo && <span className="ml-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">Nuevo</span>}</td>
                    <td className="py-2 text-xs text-pizarra">{u.dispositivo ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
