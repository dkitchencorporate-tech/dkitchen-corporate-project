import Link from 'next/link';
import type { RutaLicencia } from '@/lib/licencia-cobro';

/**
 * Puesta en marcha del licenciado (0137, 09/12/2026 · decisión de Alex): aunque haya pagado la licencia, no vende
 * hasta tener el cobro listo y el certificado de la Academia. Se enseña en lugar de lo que aún está cerrado.
 */
function Paso({ n, titulo, ok, activo, children }: { n: number; titulo: string; ok: boolean; activo: boolean; children: React.ReactNode }) {
  return (
    <li className={`rounded-2xl p-4 ring-1 ${ok ? 'bg-exito/15 ring-exito/40' : activo ? 'bg-oro/15 ring-oro/50' : 'bg-white/[0.04] ring-white/10'}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">{ok ? '✓ Hecho' : activo ? `Paso ${n} · ahora` : `Paso ${n} · 🔒`}</p>
      <p className="mt-1 font-semibold text-white">{titulo}</p>
      <div className="mt-1 text-sm text-white/70">{children}</div>
    </li>
  );
}

export default function PuestaEnMarcha({ ruta, zona }: { ruta: RutaLicencia; zona?: string }) {
  const cobroOk = ruta.cobro && ruta.prueba;
  const certOk = !!ruta.certificada_en;
  const falta = !cobroOk ? 'dejar tu cobro listo' : 'sacar el certificado de la Academia';
  return (
    <section className="rounded-[22px] border border-tinta bg-noche p-5 text-white sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-oro">{zona ? `${zona} · cerrado por ahora` : 'Tu puesta en marcha'}</p>
      <h2 className="font-display mt-2 text-2xl font-semibold">Todavía no puedes dar de alta a nadie</h2>
      <p className="mt-2 max-w-2xl text-sm text-white/70">
        Primero tienes que cobrar a tu nombre y demostrar que sabes vender. Te falta {falta}. Cuando lo tengas, se abren solas
        las altas, tu enlace y tu QR, Prospección y el Kit de venta.
      </p>
      {!ruta.activa && <p className="mt-3 rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-100">Tu licencia no está activa. Escribe a DKitchen desde el Buzón.</p>}
      <ol className="mt-5 grid gap-3 md:grid-cols-3">
        <Paso n={1} titulo="Acceso seguro" ok activo={false}>Contraseña y verificación en dos pasos.</Paso>
        <Paso n={2} titulo="Tu cobro listo" ok={cobroOk} activo={!cobroOk}>
          <span className="block">{ruta.cobro ? '✓' : '·'} Stripe «Activo»</span>
          <span className="block">{ruta.prueba ? '✓' : '·'} Prueba de cobro de 1 € pagada</span>
          {!cobroOk && <Link href="/socio/cobro" className="mt-2 inline-block font-semibold text-oro underline">Ir a Cobro →</Link>}
        </Paso>
        <Paso n={3} titulo="Certificado de la Academia" ok={certOk} activo={cobroOk && !certOk}>
          <span className="block">{ruta.lecciones} de 8 lecciones</span>
          <span className="block">{ruta.tests} de 3 tests al 90 %</span>
          <span className="block">{ruta.escenarios} de 8 escenarios aprobados</span>
          <span className="block">{Math.min(ruta.repaso.completos, 3)} de 3 días de Entrenador diario</span>
          {!certOk && <Link href="/academia" className="mt-2 inline-block font-semibold text-oro underline">Ir a la Academia →</Link>}
        </Paso>
      </ol>
    </section>
  );
}
