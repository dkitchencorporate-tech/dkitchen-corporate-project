import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroPagina, Titulo, Faq, Cierre } from '@/components/dk/Bloques';
import { Marquesina, TarjetaTilt } from '@/components/dk/Movimiento';
import Aparecer from '@/components/qr-landing/Aparecer';
import DispositivoVivo from '@/components/dk/DispositivoVivo';

/**
 * Página para emprendedores, freelances y agencias (05/12/2026, decisión de Dirección).
 * Describe el sistema completo que se entrega. Sin precios (solo en reunión) y sin
 * promesas de ingresos: se vende la herramienta y el método. Lleva al formulario «emprende».
 */
export const metadata: Metadata = {
  title: 'Monta tu negocio de apps y marcas para hostelería · DKitchen Corporate',
  description: 'Un sistema completo y listo para vender: apps de pedidos con marca propia, carta digital QR, eventos y marcas de comida a domicilio, con su panel, su central operativa, cobros y manuales. Para emprendedores, freelances y agencias.',
  alternates: { canonical: 'https://dkitchencorporate.es/emprende' },
};

const SOLICITUD = '#solicitud-emprende';

const PIEZAS: [string, string][] = [
  ['Fábrica de apps de pedidos', 'Un motor de apps instalables en el móvil con marca propia: carta, pedido, pago y club de puntos. Montas la app de un cliente en horas, no en meses.'],
  ['Carta digital QR autogestionable', 'Cada local tiene su panel para cambiar platos, precios y alérgenos. Planes mensuales listos para vender.'],
  ['Central operativa', 'Clientes, cobros, seguimiento, tareas, precios y reportes en un solo panel. Es donde se lleva el negocio de verdad.'],
  ['CRM y prospección', 'Fichas de cada local, propuestas web personalizadas, bandejas de seguimiento y simulador para enseñar al dueño cómo quedaría lo suyo.'],
  ['Cobros integrados', 'Pagos con tarjeta, suscripciones y facturación, con los importes calculados siempre en el servidor.'],
  ['Eventos y marcas', 'Formatos de eventos con su web de entradas y marcas de comida a domicilio documentadas: carta, escandallos, proveedores y guías.'],
  ['Soporte en dos niveles', 'Ayuda dentro del panel para el dueño del local y bandeja de incidencias para ti, con reglas y respuestas preparadas.'],
  ['Manuales y método', 'Manuales de uso, de venta, de expansión y de crecimiento, y la forma de trabajar con agentes que usamos nosotros.'],
  ['Infraestructura y seguridad', 'Configuración de alojamiento y base de datos, roles separados, doble factor en la central y líneas de protección ya montadas.'],
];

const PASOS: [string, string][] = [
  ['Pides el dossier', 'Te enviamos el acceso privado con todo el sistema explicado por dentro.'],
  ['Hablamos', 'Una reunión para ver tu zona y tu perfil. Recibes el contrato para leerlo antes de pagar.'],
  ['Empiezas a vender', 'Desde el día 1 tienes tus accesos, tu escaparate limpio y tu cuenta de cobro activa para cerrar Cartas QR y Auditorías.'],
];

export default function PaginaEmprende() {
  return (
    <div className="bg-white text-tinta">
      <HeroPagina etiqueta="Para emprendedores, freelances y agencias"
        titulo="Tu propio negocio de apps para hostelería, ya construido."
        sub="Somos un estudio que desarrolla sistemas y los entrega listos. Este es completo: apps de pedidos con marca propia, carta QR, eventos y marcas, con su central, sus cobros y sus manuales. Tú construyes tu cartera de clientes."
        ctas={[{ href: SOLICITUD, t: 'Pedir el dossier' }, { href: '#que-incluye', t: 'Qué incluye', secundario: true }]}
        nota="El precio va en el dossier. No prometemos ingresos: te damos la herramienta y el método."
        visual={<DispositivoVivo ancho={260} />} />

      <Marquesina oscura items={['Apps con marca propia', 'Carta QR', 'Central operativa', 'CRM y prospección', 'Cobros integrados', 'Manuales y método']} />

      <section id="que-incluye" className="scroll-mt-20 py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Qué incluye" texto="No es una plantilla. Es el sistema entero." sub="Lo mismo que usamos para vender y dar servicio, preparado para que lo uses con tus propios clientes." />
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {PIEZAS.map(([t, d], i) => (
              <Aparecer key={t} retraso={(i % 3) * 0.06}>
                <TarjetaTilt className="h-full rounded-[28px] border border-linea p-7">
                  <span className="font-display text-sm font-semibold text-vino">{String(i + 1).padStart(2, '0')}</span>
                  <p className="mt-3 text-xl font-semibold">{t}</p>
                  <p className="mt-2 text-niebla">{d}</p>
                </TarjetaTilt>
              </Aparecer>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-crema py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Qué vendes con él" texto="Cinco productos, un solo sistema." />
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <Aparecer className="rounded-[28px] bg-noche p-8 text-white md:p-10">
              <p className="text-xs uppercase tracking-[0.18em] text-vino">Producto principal</p>
              <p className="font-display mt-3 text-3xl font-semibold">App de pedidos con marca propia</p>
              <p className="mt-3 text-white/65">Para negocios de reparto y take away que quieren vender sin comisión por pedido y quedarse con sus clientes.</p>
              <Link href="/signature" className="mt-6 inline-block font-semibold text-white underline decoration-vino decoration-2 underline-offset-4">Ver cómo es</Link>
            </Aparecer>
            <div className="grid gap-4">
              {([['Carta digital QR', 'La puerta de entrada: plan Local a 1 € el primer mes.', '/qr'], ['Auditoría de canales', 'El abre-puertas: el diagnóstico que le enseña al dueño lo que pierde.', '/auditoria'], ['Eventos', 'Formatos con su web de entradas para los días flojos.', '/experience'], ['Marcas de comida a domicilio', 'Para quien tiene cocina con horas libres.', '/marcas']] as const).map(([t, d, h]) => (
                <Link key={h} href={h} className="group rounded-[24px] border border-linea bg-white p-6 transition hover:border-tinta">
                  <p className="font-semibold">{t} <span className="inline-block text-vino transition-transform group-hover:translate-x-1">→</span></p>
                  <p className="mt-1 text-sm text-niebla">{d}</p>
                </Link>
              ))}
            </div>
          </div>
          <p className="mt-8 text-sm text-niebla">Demos en vivo: <a href="https://sevenfood.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Seven Food Fries</a>, <a href="https://wingboss.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Wing Boss</a> y <a href="https://bokadipan.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Bokadipan</a>.</p>
        </div>
      </section>

      <section className="py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Cómo empieza" texto="Tres pasos, sin sorpresas." />
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PASOS.map(([t, d], i) => (
              <Aparecer key={t} retraso={i * 0.08} className="border-t border-linea-fuerte pt-6">
                <span className="acento-serif text-4xl leading-none text-vino">{i + 1}</span>
                <p className="mt-3 text-xl font-semibold">{t}</p>
                <p className="mt-2 text-niebla">{d}</p>
              </Aparecer>
            ))}
          </div>
        </div>
      </section>

      <Faq fondo="bg-crema" preguntas={[
        ['¿Necesito saber programar?', 'No. El sistema se entrega configurado, con manuales y formación. El motor no se toca: tú vendes y das servicio.'],
        ['¿Tengo que dedicarme a la hostelería?', 'No. Este sistema está pensado para quien sabe o quiere vender: emprendedores, freelances y agencias que construyen su propia cartera de clientes.'],
        ['¿Cuánto voy a ganar?', 'No lo prometemos. Depende de cuánto vendas tú. Te damos la herramienta, los precios de referencia y el método.'],
        ['¿Cuánto cuesta?', 'El precio de la licencia va en el dossier, junto con el contrato. Sin cuotas fijas: DKitchen solo cobra una comisión de lo que vendes.'],
        ['¿Qué pasa después de la entrega?', 'Tienes soporte gratuito y continuo mientras tengas la licencia, además de la Academia y los manuales.'],
      ]} />

      <Cierre titulo="Pide el dossier y lo vemos por dentro." sub="Cuéntanos a qué te dedicas y en qué zona quieres trabajar." cta={{ href: SOLICITUD, t: 'Pedir el dossier' }} secundario={{ href: '/signature', t: 'Ver el producto principal' }} />
    </div>
  );
}
