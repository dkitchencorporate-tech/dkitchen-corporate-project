import type { Metadata } from 'next';
import Image from 'next/image';
import { HeroPagina, Titulo, Cierre } from '@/components/dk/Bloques';
import { Marquesina, Contador, TarjetaTilt } from '@/components/dk/Movimiento';
import Aparecer from '@/components/qr-landing/Aparecer';
import { ModelosReales } from '@/components/dk/Modelos';
import { FondoVivo } from '@/components/dk/Movimiento';

/** Casos de éxito — rediseño 29/09/2026. Solo lo que cada cliente ha autorizado mostrar. */
export const metadata: Metadata = {
  title: 'Marcas propias de DKitchen: apps funcionando que puedes probar · DKitchen Corporate',
  description: 'Seven Food Fries, Wing Boss y Bokadipan son marcas propias de DKitchen, hechas con el mismo motor que tu app. Pruébalas y súmalas a tu cocina con el Fundador Doble.',
  alternates: { canonical: 'https://dkitchencorporate.es/casos-de-exito' },
};

const WA = '#solicitud-casos';

function Movil({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="rounded-[40px] p-[3px] shadow-[0_40px_90px_-20px_rgba(0,0,0,.6)] [background:linear-gradient(145deg,#6b707b,#1b1d22_35%,#0b0c0f_70%,#4a4e57)]">
      <div className="rounded-[37px] bg-obsidiana p-[8px]"><div className="relative aspect-[9/19] overflow-hidden rounded-[30px]"><Image src={src} alt={alt} fill sizes="260px" className="object-cover object-top" /></div></div>
    </div>
  );
}

export default function CasosDeExito() {
  return (
    <div className="bg-white text-tinta">
      <HeroPagina etiqueta="Marcas propias de DKitchen"
        titulo="No son testimonios. Son nuestras marcas, funcionando."
        sub="Seven Food Fries, Wing Boss y Bokadipan son marcas propias de DKitchen, no clientes. Están hechas con el mismo motor que tu app y puedes abrirlas y probarlas ahora mismo. Y puedes sumar una a tu cocina: con el Fundador Doble, tu app + una de estas marcas con su propia app."
        ctas={[{ href: '#modelos', t: 'Probar las apps' }, { href: '/signature#precio', t: 'Ver el Fundador Doble', secundario: true }]}
        visual={<div className="mx-auto grid max-w-[420px] grid-cols-2 gap-4"><div className="mt-10"><Movil src="/images/modelos/sevenfood-movil.jpg" alt="App de Seven Food Fries" /></div><Movil src="/images/modelos/wingboss-movil.jpg" alt="App de Wing Boss" /></div>} />

      <Marquesina oscura items={['Apps propias en producción', 'Pedido directo', 'Club de fidelización', 'Sin comisión por pedido', 'Sin apps de delivery']} />

      <section id="modelos" className="relative scroll-mt-20 overflow-hidden bg-noche py-24 text-white md:py-32">
        <FondoVivo className="opacity-50" />
        <div className="relative mx-auto max-w-6xl px-6 md:px-8">
          <Titulo oscuro etiqueta="Proyectos propios" texto="Apps hechas con DKitchen." sub="Marcas y demos propias de DKitchen, hechas con el mismo motor que tu app. Puedes probarlas ahora mismo; si te gusta una, la adaptamos a tu marca." />
          <ModelosReales />
        </div>
      </section>

      <section className="bg-crema py-20">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Aparecer className="rounded-[28px] border border-linea bg-white p-8 md:p-10">
            <p className="etiqueta-dk text-vino">Velocidad real · proyecto propio</p>
            <p className="font-display mt-2 text-3xl font-semibold md:text-4xl">Bokadipan, nuestra marca de bocadillos: una app completa en menos de 3 horas.</p>
            <p className="mt-3 max-w-2xl text-niebla">Carta, club de puntos, idiomas y pedido directo, montados sobre la misma base que Seven Food Fries y Wing Boss. Tu app no empieza de cero: empieza de algo que ya funciona.</p>
            <a href="https://bokadipan.dkitchencorporate.es/" target="_blank" rel="noopener" className="mt-5 inline-flex items-center gap-2 font-semibold">Ver Bokadipan en vivo <span className="text-vino">↗</span></a>
          </Aparecer>
        </div>
      </section>

      <Cierre titulo="Tu app, y si quieres, una de nuestras marcas." sub="Cuéntanos cómo vendes hoy y te decimos qué tendría sentido para tu negocio." cta={{ href: WA, t: 'Hablar sobre mi negocio' }} secundario={{ href: '/signature', t: 'Ver DKitchen Signature' }} />
    </div>
  );
}
