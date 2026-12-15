import type { Metadata } from 'next';
import { HeroPagina, Titulo, Cierre } from '@/components/dk/Bloques';
import { Marquesina, TarjetaTilt } from '@/components/dk/Movimiento';
import Aparecer from '@/components/qr-landing/Aparecer';
import { CocinaMultimarca } from '@/components/dk/PiezasProductos';
import { MARCAS } from '@/lib/marcas-data';

/** Catálogo de marcas virtuales — rediseño 29/09/2026. Palabra clave: marcas virtuales para restaurantes. */
export const metadata: Metadata = {
  title: 'Marcas virtuales para tu cocina, listas para operar · DKitchen Corporate',
  description: 'Marcas de comida a domicilio con su propia app, exclusiva en 3 km. Se suman a tu app con el Fundador Doble: 2 apps por el precio de 1 (500 € + IVA y 120 €/mes).',
  alternates: { canonical: 'https://dkitchencorporate.es/marcas' },
};

const COLORES = ['#B23A48', '#2F8F6B', '#6E0C2B', '#5B3E8A', '#3B6EA5', '#D99A1E'];
const wa = (n: string) => `#solicitud-marcas~${encodeURIComponent(n)}`;

export default function PaginaMarcas() {
  return (
    <div className="bg-white text-tinta">
      <HeroPagina etiqueta="Marcas virtuales"
        titulo="Seis marcas documentadas. Cuatro, ya con su propia app."
        sub="No son ideas por desarrollar: son marcas desarrolladas y documentadas: carta, precios, proveedores, escandallos, guías de cocina, packaging y, en cuatro de ellas, app propia en línea que puedes probar. Somos proveedores, no socios: tú operas tu cocina y te quedas tus ventas."
        ctas={[{ href: '#catalogo', t: 'Ver el catálogo' }, { href: '/dark-kitchen', t: 'Cómo funciona', secundario: true }]}
        nota="Se suman a tu app con el Fundador Doble: tu app + una marca con su propia app por 500 € de entrada, 1 mes incluido y 120 €/mes (+ IVA). Marca extra: +290 € y +29 €/mes. Exclusiva en 3 km. Las marcas no se venden solas."
        visual={<CocinaMultimarca />} />

      <Marquesina oscura items={MARCAS.map((m) => m.nombre)} />

      <section id="catalogo" className="scroll-mt-20 py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Catálogo" texto="Elige la que encaja con tu cocina." sub="Cada marca incluye carta, precios de referencia y un formato de evento con el que funciona especialmente bien." />
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {MARCAS.map((m, i) => (
              <Aparecer key={m.slug} retraso={(i % 2) * 0.08}>
                <TarjetaTilt className="group relative h-full overflow-hidden rounded-[32px] bg-noche p-8 text-white">
                  <div aria-hidden="true" className="absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-60 blur-2xl transition-transform duration-700 group-hover:scale-125" style={{ background: `radial-gradient(closest-side, ${COLORES[i % COLORES.length]}, transparent)` }} />
                  <p className="relative text-xs uppercase tracking-[0.22em]" style={{ color: COLORES[i % COLORES.length] }}>{m.concepto}</p>
                  <p className="font-display relative mt-2 text-4xl font-semibold">{m.nombre}</p>
                  <p className="relative mt-3 text-white/65">{m.descripcion}</p>
                  <ul className="relative mt-6 divide-y divide-white/10 border-y border-white/10 text-sm">
                    {m.menu.slice(0, 5).map((it) => (
                      <li key={it.nombre} className="flex items-baseline gap-3 py-2.5"><span>{it.nombre}</span><span className="flex-1 border-b border-dotted border-white/20" /><span className="whitespace-nowrap font-semibold">{it.precio}</span></li>
                    ))}
                  </ul>
                  <p className="relative mt-5 text-sm text-white/50">Evento ideal: {m.formatoEvento}</p>
                  <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                    <a href={`/pagar/marca?marca=${m.slug}`} className="inline-block rounded-full bg-white px-6 py-3 text-sm font-semibold text-tinta">Sumar {m.nombre} a mi cocina</a>
                    <a href={wa(m.nombre)} className="py-2 text-sm font-semibold text-white/75 underline underline-offset-4 hover:text-white">Preguntar antes</a>
                  </div>
                </TarjetaTilt>
              </Aparecer>
            ))}
          </div>
        </div>
      </section>

      <Cierre titulo="Tu cocina, con marcas que ya venden." sub="Cuéntanos qué cocina tienes y te decimos qué marca encaja mejor." cta={{ href: '#solicitud-marcas', t: 'Hablar con DKitchen' }} secundario={{ href: '/experience', t: 'Usarla en un evento' }} />
    </div>
  );
}
