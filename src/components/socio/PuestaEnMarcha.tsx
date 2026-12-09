import Link from 'next/link';
import type { RutaLicencia } from '@/lib/licencia-cobro';

/**
 * Puesta en marcha del licenciado (0137, 09/12/2026 · decisión de Alex): aunque haya pagado la licencia, no vende
 * hasta tener el cobro listo, sus datos fiscales (0140: salen en los contratos) y el certificado de la Academia.
 * Se enseña en lugar de lo que aún está cerrado.
 */
function Paso({ n, titulo, tiempo, ok, activo, children }: { n: number; titulo: string; tiempo?: string; ok: boolean; activo: boolean; children: React.ReactNode }) {
  return (
    <li className={`rounded-2xl p-4 ring-1 ${ok ? 'bg-exito/15 ring-exito/40' : activo ? 'bg-oro/15 ring-oro/50' : 'bg-white/[0.04] ring-white/10'}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">{ok ? '✓ Hecho' : activo ? `Paso ${n} · el siguiente` : `Paso ${n}`}{!ok && tiempo ? ` · ${tiempo}` : ''}</p>
      <p className="mt-1 font-semibold text-white">{titulo}</p>
      <div className="mt-1 space-y-1 text-sm text-white/75">{children}</div>
    </li>
  );
}

const enlace = 'mt-2 inline-block font-semibold text-oro underline';

export default function PuestaEnMarcha({ ruta, zona }: { ruta: RutaLicencia; zona?: string }) {
  const cobroOk = ruta.cobro && ruta.prueba;
  const certOk = !!ruta.certificada_en;
  const fiscalOk = !!ruta.fiscal;
  const conductaOk = !!ruta.conducta;
  const quedan = [cobroOk, fiscalOk, certOk, conductaOk].filter((x) => !x).length;
  // El primer paso sin hacer es «el siguiente»; los demás se pueden adelantar en cualquier orden.
  const siguiente = !cobroOk ? 2 : !fiscalOk ? 3 : !certOk ? 4 : !conductaOk ? 5 : 0;
  const titular = quedan === 0 ? 'Todo listo: estamos activando tu agencia'
    : quedan === 1 ? 'Te queda un paso para tu primera alta'
    : `Estás a ${quedan} pasos de tu primera alta`;
  return (
    <section className="rounded-[22px] border border-tinta bg-noche p-5 text-white sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-oro">{zona ? `${zona} · se abre al terminar tu puesta en marcha` : 'Tu puesta en marcha'}</p>
      <h2 className="font-display mt-2 text-2xl font-semibold">{titular}</h2>
      <p className="mt-2 max-w-2xl text-sm text-white/75">
        Vamos paso a paso. Cada paso deja tu agencia preparada para trabajar con tranquilidad: cobrar a tu nombre, que los
        contratos de tus clientes salgan con tus datos y llegar a cada visita sabiendo qué decir. Al completarlos se abren solas
        las altas, tu enlace y tu QR, Prospección y el Kit de venta.
      </p>
      {!ruta.activa && <p className="mt-3 rounded-2xl bg-oro/15 px-4 py-3 text-sm text-white ring-1 ring-oro/40">
        {ruta.suspendida
          ? <>Tu licencia está suspendida{ruta.suspension_motivo ? `: ${ruta.suspension_motivo.charAt(0).toLowerCase()}${ruta.suspension_motivo.slice(1)}` : ''}. Tus clientes siguen con su servicio. Escríbenos desde el Buzón y lo revisamos contigo.</>
          : 'Tu licencia está en pausa en este momento. Escríbenos desde el Buzón y lo revisamos contigo.'}
      </p>}
      <ol className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Paso n={1} titulo="Tu acceso seguro" ok activo={false}>
          <span className="block">Tu cuenta ya está protegida con contraseña y verificación en dos pasos.</span>
        </Paso>
        <Paso n={2} titulo={cobroOk ? "Tu cobro con Stripe" : "Activa tu cobro con Stripe"} tiempo="unos 20 min" ok={cobroOk} activo={siguiente === 2}>
          <span className="block">Stripe es la pasarela con la que cobrarás a tus clientes, a tu nombre y directamente en tu cuenta. Es lo que te permite cerrar tu primer cliente y empezar tu cartera.</span>
          <span className="block">Después harás una prueba de 1 € para comprobar que todo llega bien.</span>
          <span className="block pt-1">{ruta.cobro ? '✓' : '○'} Cuenta de Stripe activa</span>
          <span className="block">{ruta.prueba ? '✓' : '○'} Prueba de 1 €</span>
          {!cobroOk && <Link href="/socio/cobro" className={enlace}>Activar mi cobro →</Link>}
        </Paso>
        <Paso n={3} titulo={fiscalOk ? "Tus datos fiscales" : "Añade tus datos fiscales"} tiempo="2 min" ok={fiscalOk} activo={siguiente === 3}>
          <span className="block">Cuando un cliente se dé de alta contigo, su contrato se genera solo, con tus datos como proveedor. Los escribes una vez y sirven para todos.</span>
          {!fiscalOk && <Link href="/socio/cobro#fiscal" className={enlace}>Añadir mis datos →</Link>}
        </Paso>
        <Paso n={4} titulo="Tu certificado de la Academia" tiempo="a tu ritmo" ok={certOk} activo={siguiente === 4}>
          <span className="block">Te prepara para tus primeras visitas: el producto, cómo presentarlo y qué responder. Si un test no sale, lo repites; tras dos intentos fallidos seguidos, descansas 24 h y vuelves con lo repasado.</span>
          <span className="block pt-1">{ruta.lecciones} de 8 lecciones · {ruta.tests} de 3 tests</span>
          <span className="block">{ruta.escenarios} de 8 escenarios · {Math.min(ruta.repaso.completos, 3)} de 3 días de Entrenador</span>
          {!certOk && <Link href="/academia" className={enlace}>{ruta.lecciones ? 'Seguir en la Academia →' : 'Empezar la Academia →'}</Link>}
        </Paso>
        <Paso n={5} titulo="Tus compromisos como licenciado" tiempo="5 min" ok={conductaOk} activo={siguiente === 5}>
          <span className="block">El último paso: los 12 compromisos que protegen a tus clientes, tu trabajo y la Plataforma. Los lees y los aceptas, y se abren tus altas.</span>
          <Link href="/socio/compromisos" className={enlace}>{conductaOk ? 'Consultarlos →' : siguiente === 5 ? 'Leer y aceptar →' : 'Leerlos ya →'}</Link>
        </Paso>
      </ol>
    </section>
  );
}
