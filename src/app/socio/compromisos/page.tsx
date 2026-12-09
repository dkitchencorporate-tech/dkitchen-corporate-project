import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { miRuta } from '@/lib/licencia-cobro';
import { COMPROMISOS, CONSECUENCIAS, CONDUCTA_FECHA, CONDUCTA_VERSION, VIGILANCIA } from '@/lib/conducta-licencia';
import { aceptarConductaAction } from '@/app/socio/agencia-actions';
import { Avisos } from '@/components/socio/Tareas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Compromisos · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[22px] border border-linea bg-white p-5 sm:p-6';

/**
 * Código de conducta del Licenciado (0142 · anexo del contrato, cláusula 18.4). Siempre visible; se acepta como último
 * paso de la puesta en marcha (decisión de Alex: después de cobro, datos fiscales y certificado, no antes).
 */
export default async function Compromisos({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  const [ruta, mia] = await Promise.all([
    miRuta(jwt).catch(() => null),
    comoCliente(jwt, async (c) => (await c.query<{ v: { version: string | null; en: string | null } | null }>('SELECT dk.licencia_conducta_mia() AS v')).rows[0]?.v ?? null).catch(() => null),
  ]);
  const aceptado = !!mia?.en;
  const puede = !!ruta && ruta.cobro && ruta.prueba && ruta.fiscal && !!ruta.certificada_en;
  const fecha = mia?.en ? new Date(mia.en).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }) : null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Mi Agencia · Compromisos</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">Tus compromisos como licenciado</h1>
        <p className="mt-1 max-w-2xl text-sm text-pizarra">
          Protegen a tus clientes, tu trabajo y la Plataforma con la que trabajas. Son los mismos para todos los licenciados y forman
          parte de tu contrato de licencia (anexo, cláusula 18.4). Versión {CONDUCTA_VERSION} · {CONDUCTA_FECHA}.
        </p>
      </header>
      <Avisos e={sp.e} ok={sp.ok} textoOk="Compromisos aceptados. Tus altas ya están abiertas." />

      {aceptado ? (
        <p className="rounded-2xl bg-exito/10 p-4 text-sm ring-1 ring-exito/30">✓ Los aceptaste el {fecha} (versión {mia?.version}). Puedes consultarlos aquí siempre que quieras.</p>
      ) : puede ? (
        <p className="rounded-2xl bg-oro/15 p-4 text-sm ring-1 ring-oro/40"><strong>Es tu último paso.</strong> Léelos con calma; al aceptarlos se abren tus altas, tu enlace y tu QR.</p>
      ) : (
        <p className="rounded-2xl bg-papel p-4 text-sm ring-1 ring-linea">Los aceptarás como último paso de tu puesta en marcha, cuando tengas tu cobro, tus datos fiscales y tu certificado. Puedes leerlos ya. <Link href="/socio/hoy" className="font-semibold text-vino underline">Ver mi puesta en marcha →</Link></p>
      )}

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Tus {COMPROMISOS.length} compromisos</h2>
        <ol className="mt-4 space-y-4">
          {COMPROMISOS.map((c) => (
            <li key={c.n} className="flex gap-3">
              <span className="font-display mt-0.5 w-7 shrink-0 text-lg font-bold text-vino">{c.n}</span>
              <div>
                <p className="font-semibold">{c.titulo} <span className="ml-1 rounded-full bg-papel px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-niebla">{c.gravedad}</span></p>
                <p className="mt-1 text-sm text-pizarra">{c.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Si un compromiso no se cumple</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {CONSECUENCIAS.map((x, i) => <li key={x.nivel}><strong>{i + 1}. {x.nivel}.</strong> {x.texto}</li>)}
        </ol>
        <p className="mt-3 text-sm text-pizarra">Además, Stripe aplica sus propias condiciones a tu cuenta, y tus clientes pueden reclamarte con el apoyo de DKitchen.</p>
      </section>

      <section className={tarjeta}>
        <h2 className="font-display text-xl font-semibold">Lo que la Plataforma vigila, y lo que no</h2>
        <ul className="mt-3 space-y-1.5 text-sm">{VIGILANCIA.map((v) => <li key={v}>· {v}</li>)}</ul>
        <p className="mt-3 text-xs text-niebla">Contrato de licencia, cláusula 6.7. Así se calcula tu tarifa de uso con exactitud y se protege a tus clientes.</p>
      </section>

      {!aceptado && puede && (
        <form action={aceptarConductaAction} className={`${tarjeta} space-y-4`}>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="acepto" value="si" required className="mt-1 h-5 w-5 shrink-0 accent-vino" />
            <span>He leído y acepto el Código de conducta del Licenciado (versión {CONDUCTA_VERSION}), anexo a mi contrato de licencia. Sé que se guardan la fecha, la hora y la versión de mi aceptación.</span>
          </label>
          <button type="submit" className="min-h-[48px] rounded-full bg-vino px-6 text-sm font-semibold text-white">Aceptar y abrir mis altas</button>
        </form>
      )}
    </div>
  );
}
