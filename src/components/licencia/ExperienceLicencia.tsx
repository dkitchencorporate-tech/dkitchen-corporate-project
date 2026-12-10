import Image from 'next/image';
import Aparecer from '@/components/qr-landing/Aparecer';
import { Titulo } from '@/components/dk/Bloques';
import { FondoVivo } from '@/components/dk/Movimiento';
import { TaquillaViva } from '@/components/dk/PiezasProductos';
import { FORMATOS_EXPERIENCE, rutaImagen } from '@/lib/experience-formatos';
import { EXPERIENCE, LICENCIA } from '@/lib/pricing-config';

/** Experience explicado a quien lo va a vender (10/12/2026, Alex): qué es, quién hace qué, precio y tu parte. */
const eur = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const T = EXPERIENCE.tarifas;
const V = LICENCIA.reparto.vitalicia.experienceAuditoria, P = LICENCIA.reparto.pro.experienceAuditoria;
const PASOS: [string, string][] = [
  ['Tú encuentras el local', 'Uno con un martes flojo, una terraza vacía o una cocina con ganas de lucirse. Elegís juntos uno de los 7 formatos y cobras la tarifa del evento.'],
  ['DKitchen lo monta', 'Guía del evento, piezas digitales y flyer, web de venta de entradas y campaña de anuncios. En unas 3 semanas está listo.'],
  ['El local llena y cobra', 'Cada entrada lleva un QR de un solo uso para la puerta, y la taquilla entra en la cuenta del local, sin comisión por entrada.'],
];

export default function ExperienceLicencia() {
  return (
    <section id="experience" className="relative scroll-mt-16 overflow-hidden bg-noche py-20 text-white md:py-28">
      <FondoVivo />
      <div className="relative mx-auto max-w-6xl px-5 md:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <div>
            <Titulo oscuro etiqueta="DKitchen Experience" texto="Vendes una noche llena, no un cartel." sub="Es un evento con entradas, ya diseñado de principio a fin. El restaurante pone la cocina y el local; el formato, la web de entradas y los anuncios ya están hechos." />
            <ol className="mt-8 space-y-5">
              {PASOS.map(([t, d], i) => (
                <Aparecer key={t} retraso={i * 0.07} className="grid grid-cols-[40px_1fr] gap-4"><span className="acento-serif text-4xl leading-none">{i + 1}</span><div><p className="text-lg font-semibold">{t}</p><p className="mt-1 text-white/65">{d}</p></div></Aparecer>
              ))}
            </ol>
          </div>
          <div>
            <TaquillaViva />
            <p className="mt-4 text-center text-xs text-white/50">Así sigue el local su venta de entradas. Cifras de ejemplo.</p>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {FORMATOS_EXPERIENCE.map((f, i) => (
            <Aparecer key={f.slug} retraso={(i % 4) * 0.05} className={`group relative overflow-hidden rounded-[22px] ring-1 ring-white/10 ${i ? 'aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5]' : 'col-span-2 aspect-[16/10] sm:aspect-[2/1] lg:aspect-auto'}`}>
              {f.imagen && <Image src={rutaImagen(f.slug, i ? '4x5' : '16x9')} alt={f.imagen.alt} fill sizes={i ? '(min-width:1024px) 280px, 50vw' : '(min-width:1024px) 570px, 100vw'} className="object-cover transition-transform duration-700 group-hover:scale-105" />}
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-noche via-noche/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 md:p-5"><p className={`font-display font-semibold leading-tight ${i ? 'text-lg md:text-xl' : 'text-2xl md:text-3xl'}`}>{f.nombre}</p><p className={`mt-1 text-sm leading-snug text-white/70 ${i ? 'hidden sm:block' : ''}`}>{f.frase}</p></div>
            </Aparecer>
          ))}
        </div>

        <Aparecer className="mt-6 grid gap-6 rounded-[28px] border border-oro/40 bg-oro/[0.08] p-6 md:grid-cols-[1fr_1fr_1.2fr] md:p-8">
          <div><p className="text-sm text-white/60">Primer evento de un local</p><p className="font-display mt-1 text-4xl font-semibold">{eur(T.primeraVez.precio)}</p><p className="mt-1 text-sm text-white/60">sin IVA · baja hasta {eur(T.reusoFidelizado.precio)} cuando repite</p></div>
          <div><p className="text-sm text-white/60">Tu parte con la vitalicia ({V} %)</p><p className="font-display mt-1 text-4xl font-semibold text-oro">{eur(T.primeraVez.precio * V / 100)}</p><p className="mt-1 text-sm text-white/60">o {eur(T.primeraVez.precio * P / 100)} con la Pro ({P} %)</p></div>
          <p className="self-center text-[15px] leading-relaxed text-white/75">Un evento que funciona se repite. El mismo formato vuelve en otra fecha a un precio menor para el local, y tú cobras tu parte cada vez. La publicidad y los flyers los paga el local.</p>
        </Aparecer>
      </div>
    </section>
  );
}
