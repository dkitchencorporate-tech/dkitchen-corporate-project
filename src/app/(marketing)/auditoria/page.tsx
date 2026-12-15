import type { Metadata } from 'next';
import { HeroPagina, Titulo, Dolores, Faq, Cierre } from '@/components/dk/Bloques';
import { Marquesina } from '@/components/dk/Movimiento';
import Aparecer from '@/components/qr-landing/Aparecer';
import { InformeMarca } from '@/components/dk/PiezasProductos';
import { AUDITORIA_CANALES } from '@/lib/pricing-config';

/** Auditoría de canales — rediseño 29/09/2026. Palabra clave: auditoría ficha Google restaurante. */
export const metadata: Metadata = {
  title: 'Diagnóstico de marca a domicilio para tu cocina · 47 €',
  description: 'Analizamos tu cocina, tus horas muertas, tu zona y tus plataformas, y te decimos qué marca de domicilio encaja y con qué costes. Por escrito. 47 €, descontables del Fundador Doble.',
  alternates: { canonical: 'https://dkitchencorporate.es/auditoria' },
};

const WA = '/pagar/auditoria';

export default function PaginaAuditoria() {
  return (
    <div className="bg-white text-tinta">
      <HeroPagina etiqueta="Diagnóstico de marca a domicilio"
        titulo="Tu cocina tiene horas libres. ¿Qué marca le encaja?"
        sub="Analizamos tu cocina, tus horas muertas, tu zona y las plataformas donde estás, y te decimos qué marca de domicilio de DKitchen encaja contigo y con qué costes. Te lo entregamos por escrito, sin reuniones."
        ctas={[{ href: WA, t: 'Pedir mi diagnóstico · 47 € + IVA' }, { href: '#incluye', t: 'Qué incluye', secundario: true }]}
        nota="Pago único, descontable si contratas el Fundador Doble. Es un diagnóstico, no una promesa de ventas."
        visual={<InformeMarca />} />

      <Marquesina oscura items={['Horas libres de tu cocina', 'Qué marca encaja', 'Equipo y maquinaria', 'Food cost', 'Inversión de arranque', 'Plan de 30 días']} />

      <section className="bg-crema py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="El problema" texto="Tu cocina está pagada también cuando no cocina." />
          <Dolores items={[
            ['Horas muertas entre servicios.', 'Alquiler, luz y equipo cuestan lo mismo con la cocina parada.'],
            ['No sabes qué marca te encaja.', 'Alitas, patatas o bocadillos no piden lo mismo de equipo ni de personal.'],
            ['Probar a ciegas sale caro.', 'Una marca mal elegida deja producto en la cámara y pedidos que no llegan.'],
            ['El food cost, sin calcular.', 'Sin escandallo no sabes si cada pedido te deja dinero.'],
          ]} cta={{ href: WA, t: 'Quiero saber qué marca me encaja →' }} />
        </div>
      </section>

      <section id="incluye" className="scroll-mt-20 py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Cómo funciona" texto="Tres pasos. Por escrito. Un plan." />
          <ol className="mt-14 grid gap-8 md:grid-cols-3">
            {([['Tu cocina y tu zona', 'Equipo, horas libres, plataformas en las que estás y competencia de reparto a tu alrededor.'], ['La marca que encaja', 'Qué marca de DKitchen (con su propia app) aprovecha lo que ya tienes, y si está libre en tus 3 km.'], ['Números de coste', 'Escandallo orientativo y lo que cuesta ponerla en marcha. Nunca promesas de ventas.']] as [string, string][]).map(([t, d], i) => (
              <Aparecer key={t} retraso={i * 0.08}><li className="border-t-2 border-tinta pt-5"><p className="font-display text-sm font-semibold text-vino">0{i + 1}</p><p className="mt-1 text-xl font-semibold">{t}</p><p className="mt-2 text-niebla">{d}</p></li></Aparecer>
            ))}
          </ol>
          <Aparecer className="mt-16 grid items-center gap-8 rounded-[32px] bg-noche p-8 text-white md:grid-cols-2 md:p-12">
            <div>
              <p className="etiqueta-dk text-vino">Oferta de lanzamiento</p>
              <p className="mt-3 flex items-baseline gap-4">
                <span className="font-display text-2xl text-white/45 line-through">{AUDITORIA_CANALES.precioAncla} €</span>
                <span className="font-display text-7xl font-semibold">{AUDITORIA_CANALES.precioOferta} €</span>
                <span className="self-end pb-3 text-lg text-white/60">+ IVA</span>
              </p>
              <p className="mt-2 text-white/60">Pago único (antes {AUDITORIA_CANALES.precioAncla} €) · por escrito · descontable del Fundador Doble</p>
            </div>
            <div className="md:text-right"><a href={WA} className="inline-block rounded-full bg-vino px-8 py-4 text-[15px] font-semibold shadow-[0_10px_40px_rgba(163,24,74,.45)]">Pedir mi diagnóstico</a></div>
          </Aparecer>
        </div>
      </section>

      <Faq preguntas={[
        ['¿Me garantizáis más clientes?', 'No. Es un diagnóstico: te decimos qué falla y cómo arreglarlo. La ejecución es tuya o, si lo prefieres, la hacemos con otro de nuestros servicios.'],
        ['¿Qué necesito?', 'Rellenar un formulario corto: tu cocina, tu equipo, tus horarios, tus plataformas y los datos básicos de tu carta. Lo demás lo miramos nosotros.'],
        ['¿Y si el problema es más grande que un parche?', 'Te lo diremos. Si hace falta algo estructural, el paso natural es tu propia app con DKitchen Signature.'],
      ]} />

      <Cierre titulo="Tus horas libres pueden ser otra marca." sub="Por 47 € sabrás cuál te encaja y lo que cuesta ponerla en marcha." cta={{ href: WA, t: 'Pedir mi diagnóstico' }} secundario={{ href: '/signature', t: 'Ver DKitchen Signature' }} />
    </div>
  );
}
