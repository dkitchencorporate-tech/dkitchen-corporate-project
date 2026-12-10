import type { Metadata } from 'next';
import MundoLicencia, { PieLicencia } from '@/components/licencia/MundoLicencia';
import Link from 'next/link';
import { Titulo, Faq, Cierre } from '@/components/dk/Bloques';
import { FondoVivo, TextoRevelado, BotonMagnetico, Marquesina, TarjetaTilt } from '@/components/dk/Movimiento';
import Aparecer from '@/components/qr-landing/Aparecer';
import VistaExplosionada from '@/components/dk/VistaExplosionada';
import AppsReales from '@/components/licencia/AppsReales';
import ExperienceLicencia from '@/components/licencia/ExperienceLicencia';
import ComparativaLicencia, { type FilaComparativa } from '@/components/licencia/ComparativaLicencia';
import { AUDITORIA_CANALES, BASE_OPERATIVA, FUNDADOR, LICENCIA, QR_MENU, precioVitalicia } from '@/lib/pricing-config';

/**
 * Agencia DKitchen · página pública de la licencia (oferta v6 DEFINITIVA, 09/12/2026, cerrada por Alex).
 * Texto fuente: 00 PRIVADO DIRECCION/LICENCIA VIGENTE/09_OFERTA_LICENCIA_v6_TEXTO_PUBLICO (Central 7dde863c).
 * Precios de la licencia CON IVA incluido (pricing-config LICENCIA); los de los productos para restaurantes, sin IVA.
 * Sin promesas de ingresos. Las sesiones gratis de la comunidad solo se muestran cuando exista su enlace (COMUNIDAD).
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Agencia DKitchen · Monta tu agencia de apps para restaurantes, sin programar',
  description: 'Licencia para vender apps de pedidos, cartas digitales QR y marcas de comida a domicilio a restaurantes. El producto, la técnica y la formación ya están hechos. Garantía de 15 días sin preguntas.',
  alternates: { canonical: 'https://dkitchencorporate.es/emprende' },
};

/** Comunidad con las sesiones gratis (Skool). Vacío = no se publica nada de ella (doc 11, pieza 21). */
const COMUNIDAD = '';

const eur2 = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const eur0 = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 }) + ' €';
const RV = LICENCIA.reparto.vitalicia;
const RP = LICENCIA.reparto.pro;
const QR = QR_MENU.planes;
const T1 = BASE_OPERATIVA.mantenimiento.tramos[0];
const FS = FUNDADOR.signature;
const PAGAR_VITALICIA = '/pagar/licencia';
const PAGAR_PRO = '/pagar/licencia-pro';

const PRODUCTOS: [string, string, string, string][] = [
  ['App de pedidos Signature', 'App con la marca del negocio, pago con tarjeta en su propia pasarela, club de puntos y panel de cocina. Sin comisión por pedido.', 'Pizzerías, hamburgueserías, negocios con reparto o para llevar',
    `${eur0(BASE_OPERATIVA.pagoUnico)} de alta (o ${BASE_OPERATIVA.fraccionado.cuotas} pagos de ${eur0(BASE_OPERATIVA.fraccionado.importeCuota)}) + desde ${eur0(T1.cuota)}/mes, con los ${BASE_OPERATIVA.mantenimiento.mesesGratis} primeros meses incluidos. Precio Fundador (plazas limitadas): ${eur0(FS.entrada)} de alta y ${eur0(FS.mensual)}/mes hasta completar el primer año.`],
  ['Carta digital QR', 'El negocio sube la foto de su carta y la IA la monta. La actualiza él mismo.', 'Bares, cafeterías y restaurantes', `${QR.basico.mensual}, ${QR.ampliado.mensual} o ${QR.sala.mensual} €/mes`],
  ['Marcas de comida a domicilio', '6 marcas desarrolladas y documentadas: carta, precios, proveedores, escandallos, guías de cocina y packaging. 3 tienen su app en línea para que la pruebes.', 'Quien tiene local o cocina y quiere vender más a domicilio', 'Desde 1.200 € por marca + cuota de 89 a 220 €/mes según volumen'],
  ['Experience', 'Eventos con venta de entradas, sin comisión por entrada para el local.', 'Locales que organizan eventos', '99-299 €'],
  ['Auditoría de canales', 'Dónde pierde clientes el negocio. Es la puerta de entrada.', 'Cualquier local', `${AUDITORIA_CANALES.precioOferta} €`],
];

const SISTEMA: [string, string][] = [
  ['Mi Agencia, tu centro de mando', 'CRM de prospección por zonas, demo automática de cada negocio con su carta y su logo en segundos, propuestas que te avisan cuando el cliente las abre, enlaces de pago, contratos, tu cartera, tu reparto y tus facturas.'],
  ['Fábrica de apps', 'La app de cada cliente, con su base de datos, su alojamiento y su dominio, desde un botón.'],
  ['Tu enlace personal', 'La web de DKitchen limpia, con tu código. Todo lo que entra por ella (formularios, altas y pagos) queda a tu nombre.'],
  [`Protección de ${LICENCIA.proteccionDias} días`, `Si un negocio al que enviaste una propuesta o una demo desde Mi Agencia contrata en los ${LICENCIA.proteccionDias} días siguientes, es tuyo.`],
  ['Panel de cada cliente', 'Su carta, sus pedidos, sus QR de mesa, sus reseñas y sus textos legales.'],
  ['Diseño de cada app', `Lo haces tú con la IA de diseño (si superas su formación) o lo encargas al estudio por ${LICENCIA.disenoEstudio.app} € (${LICENCIA.disenoEstudio.conSoporte} € con ${LICENCIA.disenoEstudio.mesesSoporte} meses de cambios). Puedes repercutirlo a tu cliente.`],
];

const FORMACION: [string, string][] = [
  ['Puesta en marcha', '5 módulos, unos 45 minutos: te das de alta, conectas tu pasarela de cobro, conoces Mi Agencia y la fábrica, y sabes encargar un diseño y usar los contratos.'],
  ['Academia de ventas', '8 niveles que se desbloquean a medida que avanzas (unos 104 minutos, 125 preguntas y 23 situaciones de práctica): a quién venderle, qué decir, objeciones, demo y cierre.'],
  ['Plan Primer Cliente', 'Una guía paso a paso para conseguir tu primer cliente: qué negocio buscar, qué enseñarle, cómo cobrarle y qué publicar.'],
  ['Contenido para vender, ya hecho', 'Guiones de llamada y de visita, respuestas a objeciones, textos y piezas para anuncios y redes, y flyers impresos (en España).'],
  ['Motor de vídeo', 'Reels y vídeos con voz, efectos y tu enlace, a partir de plantillas, sin grabarte.'],
  ['Formación que se actualiza siempre, sin coste', 'Nuevas técnicas de venta y crecimiento, novedades de la plataforma, cómo sacar partido al motor de vídeo, crear imágenes con IA y las herramientas de IA que te recomendamos.'],
  ['Acompañamiento', 'Reuniones de equipo cada 15 días en directo, con grabación. IA de soporte 24/7 para ti y tus clientes, y soporte con una persona.'],
];

const COMPARATIVA: FilaComparativa[] = [
  { n: 'Lo que te quedas de cada venta', dk: `Del ${RV.marcas} al ${RP.experienceAuditoria} %`, detalle: `${RV.signatureQr}-${RP.signatureQr} % en apps y cartas QR`, crm: ['no', 'No trae nada que vender a un restaurante: el producto lo pones tú'], rev: ['medio', 'Normalmente del 15 al 50 %, o un pago único por cliente'] },
  { n: 'Coste de entrar', dk: `${eur2(precioVitalicia())}, una sola vez`, detalle: `O ${eur2(LICENCIA.pro.mensual)}/mes con la Pro. IVA incluido`, crm: ['no', 'Una cuota todos los meses, vendas o no'], rev: ['medio', 'A menudo gratis, con menos margen por venta'] },
  { n: 'Productos listos para vender', dk: '5 líneas de producto', detalle: 'App de pedidos, carta QR, marcas, eventos y auditoría', crm: ['no', 'Ninguno'], rev: ['medio', 'Normalmente uno'] },
  { n: 'Apps con la marca del cliente', dk: 'Sí, desde tu fábrica de apps', detalle: 'Con su base de datos, su alojamiento y su dominio', crm: ['no', 'No'], rev: ['medio', 'A veces'] },
  { n: 'Parte técnica', dk: 'La lleva DKitchen', detalle: 'Alojamiento, copias, actualizaciones e incidencias', crm: ['medio', 'Parcial'], rev: ['si', 'Incluida'] },
  { n: 'Formación de ventas y contenido', dk: 'Incluidos y siempre al día', detalle: 'Academia, Plan Primer Cliente, guiones y piezas', crm: ['no', 'Se pagan aparte'], rev: ['no', 'Rara vez'] },
  { n: 'Formación y soporte en español', dk: 'Siempre', crm: ['medio', 'Depende del proveedor'], rev: ['medio', 'Depende del proveedor'] },
  { n: 'Garantía al comprar', dk: `${LICENCIA.garantiaDias} días sin preguntas`, detalle: 'Te devolvemos el 100 % de lo pagado', crm: ['medio', 'Prueba gratuita'], rev: ['medio', 'Variable'] },
];
const CIFRAS: [string, string, string][] = [
  [`Hasta el ${RP.experienceAuditoria} %`, 'de cada venta, para ti', `${RV.signatureQr}-${RP.signatureQr} % en apps y cartas QR, según tu licencia.`],
  ['5 productos', 'listos para vender', 'Para el bar de barrio, la pizzería y la cocina de reparto.'],
  ['0 €/mes', 'de cuota fija con la vitalicia', 'Solo hay tarifa de uso cuando cobras a un cliente.'],
];

function BotonPlan({ href, children, claro = false }: { href: string; children: React.ReactNode; claro?: boolean }) {
  return (
    <BotonMagnetico href={href} className={claro
      ? 'inline-flex w-full items-center justify-center rounded-full border border-tinta/20 bg-white px-7 py-4 text-[15px] font-semibold text-tinta hover:border-tinta'
      : 'inline-flex w-full items-center justify-center rounded-full bg-vino px-7 py-4 text-[15px] font-semibold text-white shadow-[0_10px_40px_rgba(163,24,74,.45)] hover:bg-vino-hondo'}>{children}</BotonMagnetico>
  );
}

export default function PaginaAgencia() {
  const vitalicia = precioVitalicia();
  const lanzamiento = vitalicia === LICENCIA.vitalicia.lanzamiento;
  const pro = LICENCIA.pro.mensual;

  return (
    <div className="bg-white text-tinta">
      <MundoLicencia />
      {/* 1 · Portada */}
      <section className="relative overflow-hidden bg-noche pb-24 pt-36 text-white md:pb-32 md:pt-44">
        <FondoVivo />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 md:px-8 lg:grid-cols-[1.12fr_1fr] lg:items-start">
          <div>
            <Aparecer><p className="inline-block rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs text-white/80 backdrop-blur"><span className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-vino align-middle" /><strong className="font-semibold text-white">Agencia DKitchen</strong> · Licencia para vender apps a restaurantes</p></Aparecer>
            <TextoRevelado como="h1" texto="Monta tu agencia de apps para restaurantes, sin programar." className="font-display mt-6 text-[40px] font-semibold leading-[0.98] sm:text-7xl lg:text-[76px]" />
            <Aparecer retraso={0.25}><p className="acento-serif mt-5 text-2xl text-oro md:text-3xl">El producto, la técnica y la formación ya están hechos.</p></Aparecer>
            <Aparecer retraso={0.3}><p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">Vende apps de pedidos, cartas digitales y marcas de comida a domicilio a los restaurantes de tu zona. Tú vendes y das la cara; DKitchen pone el producto, la parte técnica y la formación.</p></Aparecer>
            <Aparecer retraso={0.35}>
              <p className="mt-6 max-w-xl text-[17px] text-white/85">Te quedas <strong className="text-white">hasta el {RP.experienceAuditoria} %</strong> de lo que cobras: el {RV.signatureQr} % de cada app y carta QR con la licencia vitalicia, sin cuota fija, o <strong className="text-white">10 puntos más</strong> con la mensual Pro.</p>
            </Aparecer>
            <Aparecer retraso={0.4} className="mt-9 flex flex-col gap-3 sm:flex-row">
              <BotonMagnetico href={PAGAR_VITALICIA} className="inline-flex items-center justify-center rounded-full bg-vino px-8 py-4 text-[15px] font-semibold text-white shadow-[0_10px_40px_rgba(163,24,74,.45)] hover:bg-vino-hondo">Quiero la licencia vitalicia · {eur2(vitalicia)}</BotonMagnetico>
              <BotonMagnetico href={PAGAR_PRO} className="inline-flex items-center justify-center rounded-full border border-white/40 bg-white/5 px-8 py-4 text-[15px] font-semibold backdrop-blur hover:border-white/60">Licencia mensual Pro · {eur2(pro)}/mes</BotonMagnetico>
            </Aparecer>
            <Aparecer retraso={0.5}>
              <p className="mt-6 text-sm leading-relaxed text-white/60">Sin programar · Sin experiencia en hostelería · Formación paso a paso incluida · En España, en remoto o en tu país · <strong className="text-white/90">Garantía de {LICENCIA.garantiaDias} días sin preguntas</strong></p>
              {COMUNIDAD && <a href={COMUNIDAD} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-oro underline underline-offset-4">¿Quieres verlo por dentro antes? Mira gratis las primeras sesiones en la comunidad DKitchen →</a>}
            </Aparecer>
          </div>
          <AppsReales />
        </div>
      </section>

      <Marquesina oscura items={['Sin programar', 'Apps con la marca del cliente', 'Carta QR con IA', 'Marcas listas para operar', 'Formación paso a paso', `Garantía de ${LICENCIA.garantiaDias} días`]} />

      {/* 2 · La oportunidad */}
      <section id="productos" className="scroll-mt-16 py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="La oportunidad" texto="Ese alguien eres tú."
            sub="Un restaurante que vende por plataformas de reparto les deja entre el 15 y el 35 % de cada pedido. Muchos otros aún no tienen ni carta digital ni pedidos propios. Necesitan su propia app, su carta digital y a alguien cercano que se lo monte y le dé servicio. Con DKitchen no desarrollas nada: eliges el producto que necesita cada negocio, lo das de alta desde tu Admin y lo acompañas como su proveedor." />
          <p className="etiqueta-dk mt-16 text-niebla">Lo que vendes y a qué precio · precios públicos y fijos, sin IVA</p>
          <div className="mt-6 divide-y divide-linea border-y border-linea">
            {PRODUCTOS.map(([n, d, quien, precio], i) => (
              <Aparecer key={n} retraso={(i % 3) * 0.05} className="grid gap-3 py-7 md:grid-cols-[1.1fr_0.8fr_1fr] md:gap-8">
                <div><p className="text-xl font-semibold">{n}</p><p className="mt-1.5 text-niebla">{d}</p></div>
                <p className="text-sm text-grafito md:pt-1.5">{quien}</p>
                <p className="text-[15px] font-semibold text-tinta md:pt-1">{precio}</p>
              </Aparecer>
            ))}
          </div>
          <p className="mt-6 text-sm text-niebla">Pruébalas como un cliente: <a href="https://sevenfood.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Seven Food Fries</a> (patatas cargadas), <a href="https://wingboss.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Wing Boss</a> (alitas) y <a href="https://bokadipan.dkitchencorporate.es/" target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">Bokadipan</a> (bocadillos de autor).</p>
        </div>
      </section>

      {/* 2b · La carta QR, desmontada en 3D (10/12, Alex) */}
      <VistaExplosionada etiqueta="Carta digital QR" titulos={['La carta que pones en cada mesa.', 'Esto es lo que vendes.', 'Y el local la cambia solo.']}
        textos={['Así la ve el comensal al escanear el QR de la mesa, sin instalar nada.', 'Fotos, precios al momento, alérgenos, reservas, idiomas y un QR que se imprime una sola vez.', 'El negocio cambia un precio desde su móvil y ya está en todas las mesas. No te llama por cada cambio.']} />
      <section className="border-b border-linea bg-crema pb-20 md:pb-28">
        <div className="mx-auto grid max-w-6xl gap-px overflow-hidden px-5 md:grid-cols-3 md:px-8">
          {([
            ['Montarla es cuestión de minutos', 'El negocio sube la foto de su carta y la IA la monta. Se revisa, se elige el estilo y se imprime el QR.'],
            [`${eur0(QR.basico.mensual)}, ${eur0(QR.ampliado.mensual)} o ${eur0(QR.sala.mensual)} al mes`, 'Tres planes sin IVA, sin permanencia para el local. Es la forma más fácil de abrir la puerta de un restaurante.'],
            [`El ${RV.signatureQr} % de cada cuota es tuyo`, `Cada mes que el local sigue, tú cobras. Con la licencia Pro, el ${RP.signatureQr} %.`],
          ] as const).map(([t, d], i) => (
            <Aparecer key={t} retraso={i * 0.06} className="border-t-2 border-vino py-6 md:pr-8"><p className="font-display text-2xl font-semibold leading-tight">{t}</p><p className="mt-2 text-niebla">{d}</p></Aparecer>
          ))}
        </div>
      </section>

      {/* 2c · Experience (10/12, Alex) */}
      <ExperienceLicencia />

      {/* 3 · El reparto */}
      <section id="reparto" className="scroll-mt-16 bg-crema py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Cómo funciona el reparto" texto="El cliente es tuyo. Lo técnico, nuestro."
            sub="Tú lo consigues, le cobras en tu propia pasarela, le facturas, lo acompañas y le das el soporte del día a día. DKitchen despliega cada app, la aloja, la protege, hace las copias, la actualiza y resuelve las incidencias técnicas." />
          <div className="mt-14 overflow-hidden rounded-[28px] border border-linea bg-white">
            <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-4 border-b border-linea bg-papel px-5 py-4 text-xs font-semibold uppercase tracking-wider text-niebla md:px-8">
              <span>De lo que cobras (sin IVA)</span><span>Vitalicia · sin cuota fija</span><span>Mensual Pro · 10 puntos más</span>
            </div>
            {([['Signature y Carta QR (altas y cuotas)', RV.signatureQr, RP.signatureQr], ['Marcas (pack y cuota)', RV.marcas, RP.marcas], ['Experience y Auditoría', RV.experienceAuditoria, RP.experienceAuditoria]] as const).map(([n, v, p]) => (
              <div key={n} className="grid grid-cols-[1.3fr_1fr_1fr] items-center gap-4 border-b border-linea px-5 py-5 last:border-0 md:px-8">
                <span className="font-semibold">{n}</span>
                <span className="font-display text-3xl font-semibold text-tinta md:text-4xl">{v} %</span>
                <span className="font-display text-3xl font-semibold text-vino md:text-4xl">{p} %</span>
              </div>
            ))}
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {([
              ['Liquidación', 'DKitchen te factura una vez al mes el uso de la plataforma, que es su parte de lo que has cobrado. Ves el detalle en Mi Agencia y se carga automáticamente.'],
              ['2 meses incluidos en cada Signature', 'Tu cliente no paga cuota los 2 primeros meses y tú no pagas nada a DKitchen por ese cliente. Tú ya has cobrado el alta, y el restaurante empieza a facturar con su app sin cuota.'],
              ['¿Cuándo compensa la Pro?', `Cuando cobras más de unos ${LICENCIA.equilibrioPro} € al mes (sin IVA): con eso, los 10 puntos extra ya cubren la cuota mensual (61,98 € + IVA). Una sola alta de Signature en el mes basta.`],
            ] as const).map(([t, d], i) => (
              <Aparecer key={t} retraso={i * 0.06} className="rounded-[24px] border border-linea bg-white p-7">
                <p className="text-lg font-semibold">{t}</p><p className="mt-2 text-niebla">{d}</p>
              </Aparecer>
            ))}
          </div>
          <Aparecer className="mt-10 rounded-[28px] bg-noche p-8 text-white md:p-12">
            <p className="etiqueta-dk text-oro">Ejemplo realista con precios vigentes · no es una promesa de ingresos</p>
            <p className="font-display mt-4 max-w-3xl text-3xl font-semibold leading-tight md:text-4xl">Cierras 3 apps Signature a precio Fundador ({eur0(FS.entrada)} de alta + {eur0(FS.mensual)}/mes) con la licencia vitalicia ({RV.signatureQr} %).</p>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="border-t border-white/15 pt-5">
                <p className="text-sm text-white/55">Altas: 3 × {eur0(FS.entrada)} = 1.500 €</p>
                <p className="font-display mt-1 text-5xl font-semibold text-oro">900 €</p>
                <p className="mt-2 text-white/70">para ti. Con un solo cliente (300 €) ya recuperas lo que te ha costado la licencia.</p>
              </div>
              <div className="border-t border-white/15 pt-5">
                <p className="text-sm text-white/55">Cuotas: 3 × {eur0(FS.mensual)} = 207 €/mes</p>
                <p className="font-display mt-1 text-5xl font-semibold text-oro">124,20 €/mes</p>
                <p className="mt-2 text-white/70">para ti, desde el tercer mes y hasta completar su primer año. Después, el {RV.signatureQr} % de su cuota normal: desde {eur0(T1.cuota)}/mes, es decir, 178,20 €/mes con 3 clientes.</p>
              </div>
            </div>
            <p className="mt-8 text-sm text-white/50">Importes antes de IVA, de las comisiones de tu pasarela y de los gastos propios de tu actividad.</p>
          </Aparecer>
        </div>
      </section>

      {/* 4 · El sistema por dentro */}
      <section className="py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="El sistema por dentro" texto="No es una plantilla. Es el sistema entero." />
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {SISTEMA.map(([t, d], i) => (
              <Aparecer key={t} retraso={(i % 3) * 0.06}>
                <TarjetaTilt className="h-full rounded-[28px] border border-linea p-7">
                  <span className="font-display text-sm font-semibold text-vino">{String(i + 1).padStart(2, '0')}</span>
                  <p className="mt-3 text-xl font-semibold">{t}</p>
                  <p className="mt-2 text-niebla">{d}</p>
                </TarjetaTilt>
              </Aparecer>
            ))}
          </div>
          <details className="mt-10 rounded-[24px] border border-linea bg-papel p-6">
            <summary className="cursor-pointer font-semibold">Para perfiles técnicos: cómo funciona por dentro</summary>
            <ul className="mt-4 space-y-2 text-[15px] text-grafito">
              <li>Aplicación Next.js y React en la nube (Vercel), con base de datos PostgreSQL en Europa (Neon).</li>
              <li>Seguridad en la propia base de datos: más de 430 funciones y 49 políticas de acceso por fila, doble factor en Mi Agencia y registro de cada inicio de sesión.</li>
              <li>Cobros con Stripe, con webhooks que no procesan dos veces el mismo pago.</li>
              <li>Cada app Signature es un despliegue independiente con su propia base de datos. La Carta QR es multicliente, con los datos de cada negocio separados.</li>
              <li>Motor de marca blanca (React 19 con API propia) y motor de vídeo (composición en HTML renderizada en la nube).</li>
              <li>Atribución por código guardada en la base de datos, con protección de 90 días.</li>
            </ul>
          </details>
        </div>
      </section>

      {/* 5 · La formación */}
      <section id="formacion" className="relative scroll-mt-16 overflow-hidden bg-noche py-24 text-white md:py-32">
        <FondoVivo />
        <div className="relative mx-auto max-w-6xl px-6 md:px-8">
          <Titulo oscuro etiqueta="La formación" texto="De cero a tu primer cliente." />
          <div className="mt-14 grid md:grid-cols-2 md:gap-x-14">
            {FORMACION.map(([t, d], i) => (
              <Aparecer key={t} retraso={(i % 2) * 0.08} className="grid grid-cols-[52px_1fr] gap-4 border-t border-white/15 py-7">
                <span className="acento-serif text-4xl leading-none text-oro">{i + 1}</span>
                <div><p className="text-xl font-semibold">{t}</p><p className="mt-2 text-white/65">{d}</p></div>
              </Aparecer>
            ))}
          </div>
          {COMUNIDAD && (
            <Aparecer className="mt-10 flex flex-col items-start justify-between gap-5 rounded-[24px] border border-oro/40 bg-oro/10 p-7 md:flex-row md:items-center">
              <div><p className="text-lg font-semibold">Míralo antes de comprar</p><p className="mt-1 text-white/70">Las primeras sesiones de uso y de formación son gratis en la comunidad DKitchen: vídeos cortos con los pasos claros.</p></div>
              <a href={COMUNIDAD} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full bg-oro px-6 py-3 font-semibold text-noche">Ver las sesiones gratis</a>
            </Aparecer>
          )}
        </div>
      </section>

      {/* 6 y 7 · Los dos planes */}
      <section id="planes" className="scroll-mt-20 bg-crema py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-6 md:px-8">
          <Titulo etiqueta="Elige cómo prefieres ganar" texto="Dos licencias. El mismo sistema." centrado />
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <Aparecer className="relative flex flex-col rounded-[32px] bg-noche p-8 text-white shadow-[0_40px_90px_-50px_rgba(62,5,21,.8)] md:p-10">
              <p className="etiqueta-dk text-oro">Oferta principal</p>
              <p className="font-display mt-3 text-3xl font-semibold">Licencia vitalicia</p>
              <p className="font-display mt-6 text-6xl font-semibold tracking-tight">{eur2(vitalicia)}</p>
              <p className="mt-2 text-white/60">Pago único · IVA incluido</p>
              {lanzamiento && <p className="mt-4 rounded-xl bg-white/10 px-4 py-3 text-sm text-white/85">Precio de lanzamiento hasta el {LICENCIA.vitalicia.finLanzamiento}. Desde el 1/2/2027: <strong>{eur2(LICENCIA.vitalicia.normal)}</strong>, sin prórrogas.</p>}
              <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-white/50">Incluye de por vida · 0 €/mes de cuota fija</p>
              <ul className="mt-3 space-y-2 text-white/80">
                <li>✓ Mi Agencia, la fábrica y todos los productos</li>
                <li>✓ Actualizaciones de la plataforma y de la formación</li>
                <li>✓ IA de soporte 24/7</li>
                <li>✓ Academia, Plan Primer Cliente y contenido para vender</li>
              </ul>
              <p className="mt-5 text-white/70">Reuniones cada 15 días y soporte con una persona durante {LICENCIA.acompanamientoMeses} meses, y después mientras tengas al menos 1 cliente activo.</p>
              <p className="mt-5 text-white/90">Reparto: te quedas el <strong>{RV.signatureQr} %</strong> (Signature y QR), el <strong>{RV.marcas} %</strong> (marcas) y el <strong>{RV.experienceAuditoria} %</strong> (Experience y Auditoría).</p>
              <div className="mt-auto pt-8"><BotonPlan href={PAGAR_VITALICIA}>Quiero la licencia vitalicia · {eur2(vitalicia)}</BotonPlan>
                <p className="mt-3 text-center text-sm text-white/55">Garantía de {LICENCIA.garantiaDias} días sin preguntas</p></div>
            </Aparecer>
            <Aparecer retraso={0.08} className="flex flex-col rounded-[32px] border border-linea bg-white p-8 md:p-10">
              <p className="etiqueta-dk text-vino">Para maximizar el reparto</p>
              <p className="font-display mt-3 text-3xl font-semibold">Licencia mensual Pro</p>
              <p className="font-display mt-6 text-6xl font-semibold tracking-tight">{eur2(pro)}<span className="font-sans text-2xl font-medium text-niebla">/mes</span></p>
              <p className="mt-2 text-niebla">IVA incluido · sin permanencia</p>
              <p className="mt-6 text-grafito">Todo lo de la vitalicia y <strong className="text-tinta">10 puntos más</strong> de reparto en todo lo que vendas: el <strong className="text-tinta">{RP.signatureQr} %</strong> (Signature y QR), el <strong className="text-tinta">{RP.marcas} %</strong> (marcas) y el <strong className="text-tinta">{RP.experienceAuditoria} %</strong> (Experience y Auditoría).</p>
              <div className="mt-6 rounded-2xl border border-vino/25 bg-vino/5 p-5">
                <p className="text-sm font-semibold uppercase tracking-wider text-vino">Solo para los {LICENCIA.pro.primeros} primeros licenciados Pro</p>
                <ul className="mt-3 space-y-2 text-[15px] text-tinta">
                  <li>✓ Asesoría personal 1 a 1 hasta que cierres tu primer cliente</li>
                  <li>✓ Tus 2 primeras cuotas, al {LICENCIA.pro.descuentoPct} %</li>
                </ul>
              </div>
              <p className="mt-6 text-sm leading-relaxed text-niebla"><strong className="text-tinta">¿Y si cancelo?</strong> Tienes {LICENCIA.cancelacionProDias} días para reactivarla o pasarte a la licencia vitalicia sin perder nada. También puedes traspasar tu cartera a otro partner autorizado y conservar así el valor de tu trabajo. Si no eliges ninguna de estas opciones, DKitchen asume directamente el soporte técnico para que ningún restaurante se quede sin servicio.</p>
              <div className="mt-auto pt-8"><BotonPlan href={PAGAR_PRO} claro>Empezar con la mensual Pro · {eur2(pro)}/mes</BotonPlan>
                <p className="mt-3 text-center text-sm text-niebla">Garantía de {LICENCIA.garantiaDias} días sin preguntas en el primer pago</p></div>
            </Aparecer>
          </div>
          <p className="mt-8 text-center text-sm text-niebla"><Link href="/documentos/contrato?modelo=licencia" className="font-semibold text-tinta underline underline-offset-4">Lee el contrato de licencia antes de pagar</Link> · Pago seguro con Stripe · Acceso inmediato a Mi Agencia y a la Academia</p>
        </div>
      </section>

      {/* 8 · Marca blanca */}
      <section className="py-20 md:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 md:grid-cols-[1.3fr_1fr] md:px-8">
          <div>
            <p className="etiqueta-dk text-vino">Para agencias con equipo técnico</p>
            <TextoRevelado texto="Software completo en Marca Blanca." className="font-display mt-4 text-4xl font-semibold leading-[1.02] md:text-5xl" />
            <ul className="mt-6 space-y-2 text-lg text-grafito">
              <li>Tu propia copia del sistema con tu marca, tu dominio y libertad total de precios, alojada en tus propias cuentas.</li>
              <li>Sin reparto: la infraestructura es tuya y te quedas el <strong className="text-tinta">100 %</strong> de lo que factures.</li>
              <li>Incluye la entrega guiada y 3 meses de acompañamiento técnico.</li>
            </ul>
            <p className="mt-5 text-sm text-niebla">La Marca Blanca es el software. Las 6 marcas de comida a domicilio son otra cosa: negocios gastronómicos que vendes a los restaurantes.</p>
          </div>
          <Aparecer className="rounded-[28px] border border-linea bg-papel p-8">
            <p className="text-lg font-semibold">Condiciones a medida de tu agencia</p>
            <p className="mt-2 text-niebla">Te enviamos el dossier técnico y las condiciones por correo.</p>
            <a href="#solicitud-marca-blanca" className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-tinta px-7 py-4 text-[15px] font-semibold text-white">Solicitar dossier y condiciones de Marca Blanca</a>
          </Aparecer>
        </div>
      </section>

      {/* 9 · Comparativa */}
      <ComparativaLicencia filas={COMPARATIVA} cifras={CIFRAS} />

      {/* 10 · Preguntas y garantías */}
      <Faq id="preguntas" ancho pie={<a href="#solicitud-emprende" className="inline-flex min-h-[44px] shrink-0 items-center font-semibold text-vino underline underline-offset-4">¿Te queda otra duda? Escríbenos →</a>} preguntas={[
        ['¿Necesito saber programar?', 'No. Todo se hace desde Mi Agencia y desde formularios guiados.'],
        ['¿Necesito experiencia en hostelería?', 'No. La formación te dice paso a paso a quién vender y qué decir.'],
        ...(COMUNIDAD ? [['¿Puedo verlo por dentro antes de comprar?', 'Sí. Las primeras sesiones de uso y formación son gratis en la comunidad DKitchen.'] as [string, string]] : []),
        ['¿Funciona solo en España o puedo operar desde otro país y 100 % en digital?', 'En España el sistema está configurado de serie en euros, con textos legales europeos (RGPD) y guías listas para operar. En remoto puedes trabajar desde cualquier ciudad o país vendiendo por videollamada, WhatsApp y anuncios. En otros países puedes operar donde funciona Stripe (la mayor parte de Europa, Estados Unidos, México y Brasil, entre otros): adaptamos la moneda, los impuestos locales y la referencia de precios a tu zona, o puedes elegir la Marca Blanca. En el resto de Latinoamérica, consúltanos antes de comprar.'],
        ['¿Quién cobra a mis clientes?', 'Tú, en tu propia pasarela (Stripe, que configuramos contigo en unos 20 minutos durante la puesta en marcha). DKitchen no toca tu dinero: te factura una vez al mes el uso de la plataforma. Y lo que cada restaurante vende a sus propios clientes lo cobra él, en su pasarela: tú no cobras por ningún restaurante, ni DKitchen cobra a tus clientes.'],
        ['¿Necesito ser autónomo o tener empresa para empezar?', 'Tú gestionas tus cobros directamente en tu pasarela y eres el único responsable de cumplir con las obligaciones fiscales y de facturación de tu país. En la Academia incluimos una guía orientativa sobre cómo darte de alta cuando empieces a facturar. DKitchen actúa exclusivamente como tu proveedor tecnológico y te emite factura por el uso de la licencia y los servicios de la plataforma. Los precios de la licencia llevan el IVA incluido.'],
        ['¿Puedo cambiar los precios?', 'Con la licencia estándar vendes a los precios oficiales de la web para España (o a los precios adaptados a tu país). En Marca Blanca pones tus propias tarifas libremente.'],
        ['¿Tengo una zona en exclusiva?', `No. El cliente es de quien lo da de alta primero, y tu trabajo queda protegido ${LICENCIA.proteccionDias} días cuando envías una propuesta o una demo desde Mi Agencia.`],
        ['¿Qué pasa si algo falla en la app de mi cliente?', 'Lo resuelve DKitchen, que es el responsable técnico. Tú solo lo comunicas.'],
        ['¿Es una red o un multinivel?', 'No. Solo ganas vendiendo productos a restaurantes. No hay comisiones por captar a otros licenciados.'],
        ['¿Qué garantía tengo al comprar?', `${LICENCIA.garantiaDias} días sin preguntas: si en los ${LICENCIA.garantiaDias} días siguientes a tu compra decides que no es para ti, te devolvemos el 100 % de lo que has pagado. Además, con cualquier licencia tienes el Plan Primer Cliente (guía paso a paso y contenido publicitario), y los ${LICENCIA.pro.primeros} primeros licenciados Pro tienen asesoría personal 1 a 1 hasta que lo cierren. No prometemos ingresos: lo que ganes depende de tu trabajo.`],
        ['¿Cómo pago?', 'Con tarjeta, mediante Stripe. Puedes leer el contrato de licencia antes de pagar. Lo aceptas al pagar y recibes acceso a Mi Agencia y a la Academia.'],
        ['¿Qué no incluye?', 'Clientes ya hechos, el código del motor (salvo en Marca Blanca) ni los gastos propios de tu actividad (tus obligaciones fiscales, las comisiones de tu pasarela y tus anuncios).'],
      ]} />

      {/* 11 · Cierre */}
      <Cierre titulo="Tu agencia, montada hoy." sub={`Garantía de ${LICENCIA.garantiaDias} días sin preguntas. Formación paso a paso desde el primer día.`}
        cta={{ href: PAGAR_VITALICIA, t: `Licencia vitalicia · ${eur2(vitalicia)}` }} secundario={{ href: PAGAR_PRO, t: `Mensual Pro · ${eur2(pro)}/mes` }} />
      <div className="bg-noche pb-10 text-center text-xs text-white/45">
        <p className="mx-auto max-w-3xl px-6">Precios de la licencia con IVA incluido; precios de los productos para restaurantes, sin IVA. Titular: ver <Link href="/aviso-legal" className="underline">aviso legal</Link> · <Link href="/privacy" className="underline">Privacidad</Link> · <Link href="/documentos/contrato?modelo=licencia" className="underline">Contrato de licencia</Link> · <a href="#solicitud-emprende" className="underline">¿Dudas? Escríbenos</a></p>
      </div>
      <PieLicencia />
    </div>
  );
}
