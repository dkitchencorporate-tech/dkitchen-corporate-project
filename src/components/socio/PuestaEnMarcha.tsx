import type { RutaLicencia } from '@/lib/licencia-cobro';
import { pasosDeLaRuta } from '@/lib/puesta-en-marcha';
import PasosMarcha from '@/components/socio/PasosMarcha';
import { Icono } from '@/components/panel/Iconos';
import Link from 'next/link';

/**
 * Puesta en marcha del licenciado (rehecha el 10/12/2026 tras verla Alex en su ordenador): un solo paso delante,
 * con lo que hay que hacer, lo que hay que tener a mano y un botón. El resto, en la lista, para saber dónde está.
 */
const SE_ABRE = ['Altas de clientes', 'Tu enlace y tu QR', 'Prospección', 'Kit de venta'];

/** Tira para las páginas donde se hace un paso (Cobro): dice cuántos lleva y cuál es el siguiente. */
export function SiguientePaso({ ruta, aqui }: { ruta: RutaLicencia; aqui: string[] }) {
  const pasos = pasosDeLaRuta(ruta);
  const sig = pasos.find((p) => !p.ok);
  if (!sig) return null;
  const dentro = aqui.includes(sig.id);
  // Con el paso a medias se nombra lo que falta: «activa tu cobro» confundía con Stripe ya conectado.
  const texto = sig.tareas.some((t) => t.ok) ? sig.tareas.find((t) => !t.ok)?.texto ?? sig.titulo : sig.titulo;
  return (
    <Link href="/socio/hoy#puesta-en-marcha" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-oro/15 px-4 py-3 text-sm ring-1 ring-oro/40 hover:bg-oro/20">
      <span><span className="font-semibold">{dentro ? 'Ahora' : 'Siguiente paso'}: {texto.charAt(0).toLowerCase()}{texto.slice(1)}.</span> Llevas {pasos.filter((p) => p.ok).length} de {pasos.length} pasos.</span>
      <span className="font-semibold text-vino">Ver mis pasos →</span>
    </Link>
  );
}

export default function PuestaEnMarcha({ ruta, zona }: { ruta: RutaLicencia; zona?: string }) {
  const pasos = pasosDeLaRuta(ruta);
  const hechos = pasos.filter((p) => p.ok).length;
  const i = pasos.findIndex((p) => !p.ok);
  const quedan = pasos.length - hechos;
  return (
    <section id="puesta-en-marcha" className="scroll-mt-20 overflow-hidden rounded-[28px] border border-linea bg-white shadow-[0_24px_60px_-40px_rgba(62,5,21,.45)]">
      <header className="p-5 sm:p-7">
        {zona && <p className="mb-3 flex items-center gap-2 text-sm font-medium text-vino"><Icono n="candado" className="h-4 w-4" />{zona}: disponible al terminar estos pasos</p>}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-semibold sm:text-3xl">{i < 0 ? 'Todo listo: estamos activando tu agencia' : quedan === 1 ? 'Te queda un paso para tu primera alta' : `Te quedan ${quedan} pasos para tu primera alta`}</h2>
            <p className="mt-1.5 max-w-xl text-sm text-pizarra">Haz uno y pasa al siguiente. Puedes parar cuando quieras: se guarda todo.</p>
          </div>
          <div className="w-full sm:w-56">
            <p className="text-sm font-medium tabular-nums">{hechos} de {pasos.length} hechos</p>
            <div className="mt-2 flex gap-1.5" aria-hidden>{pasos.map((p) => <span key={p.id} className={`h-2 flex-1 rounded-full ${p.ok ? 'bg-exito' : 'bg-linea'}`} />)}</div>
          </div>
        </div>
        {!ruta.activa && (
          <p className="mt-4 rounded-2xl bg-oro/15 px-4 py-3 text-sm ring-1 ring-oro/40">
            {ruta.suspendida
              ? <>Tu licencia está suspendida{ruta.suspension_motivo ? `: ${ruta.suspension_motivo.charAt(0).toLowerCase()}${ruta.suspension_motivo.slice(1)}` : ''}. Tus clientes siguen con su servicio. Escríbenos desde el Buzón y lo revisamos contigo.</>
              : 'Tu licencia está en pausa en este momento. Escríbenos desde el Buzón y lo revisamos contigo.'}
          </p>
        )}
      </header>
      <PasosMarcha pasos={pasos} actual={i < 0 ? pasos.length - 1 : i} />
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-linea bg-crema/60 px-5 py-4 text-sm sm:px-7">
        <span className="w-full text-pizarra sm:w-auto">Al terminar se abre solo:</span>
        {SE_ABRE.map((t) => <span key={t} className="inline-flex items-center gap-1.5 font-medium"><Icono n="candado" className="h-3.5 w-3.5 text-vino" />{t}</span>)}
      </footer>
    </section>
  );
}
