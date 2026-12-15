'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import Aparecer from '@/components/qr-landing/Aparecer';
import { Marco, PantallaDesplazable } from '@/components/dk/Modelos';
import { CocinaMultimarca, InformeVivo } from '@/components/dk/PiezasProductos';
import { rutaImagen } from '@/lib/experience-formatos';
import { AUDITORIA_CANALES, BASE_OPERATIVA, DARK_KITCHEN, EXPERIENCE, FUNDADOR, LICENCIA, QR_MENU, SERVICIOS_QR, miles } from '@/lib/pricing-config';
import { MENSUALIDAD_AUDITORIA, MENSUALIDAD_CARTA, MENSUALIDAD_EXPERIENCE, MENSUALIDAD_MARCAS, MENSUALIDAD_SIGNATURE } from './mensualidades';
import { Cuenta, Ficha, Indice, MatrizMarcas, Oferta, PlanCtx, Tabla, eur, type Plan } from './FichaProducto';

/**
 * Lo que vende el licenciado, producto a producto (10/12/2026, Alex): a quién, cómo, cada precio, cada oferta y lo
 * que se queda de cada uno. Ni un importe escrito a mano: precios y reparto salen de pricing-config, y las ofertas
 * Fundador solo se enseñan si la base dice que el programa está abierto (valen para todos los licenciados).
 */
export interface FundadorVista { plazas: number; hasta: string | null }

const B = BASE_OPERATIVA, M = B.mantenimiento, FS = FUNDADOR.signature, Q = QR_MENU.planes, R = DARK_KITCHEN.rutaB.desarrolloPorMarca, X = EXPERIENCE.tarifas;
const CUOTAS_ANO = 12 - M.mesesGratis;

const Telefono = ({ children, pie }: { children: React.ReactNode; pie: string }) => (
  <div className="mx-auto w-[220px] [zoom:.85] sm:[zoom:1]"><Marco>{children}</Marco><p className="mt-3 text-center text-xs text-white/55">{pie}</p></div>
);

/** La carta de demostración, en vivo: solo se carga al acercarse. */
function CartaViva() {
  const [cargar, setCargar] = useState(false);
  return (
    <motion.div onViewportEnter={() => setCargar(true)} viewport={{ once: true, margin: '300px' }}>
      <Telefono pie="Carta de demostración, en vivo">
        {cargar ? <iframe src="/demo/carta?plantilla=tapas&embed=1&muestra=local" title="Carta digital de demostración" loading="lazy" tabIndex={-1} style={{ width: 390, height: 845, transform: `scale(${196 / 390})`, transformOrigin: '0 0' }} className="pointer-events-none absolute left-0 top-0 border-0 lg:pointer-events-auto" /> : <div className="absolute inset-0 animate-pulse bg-white/5" />}
      </Telefono>
    </motion.div>
  );
}

const Cartel = ({ slug, alt, className = '' }: { slug: string; alt: string; className?: string }) => (
  <div className={`relative aspect-[4/5] overflow-hidden rounded-[20px] ring-1 ring-white/15 ${className}`}><Image src={rutaImagen(slug, '4x5')} alt={alt} fill sizes="(min-width:1024px) 220px, 45vw" className="object-cover" /></div>
);

export default function ProductosLicencia({ fundador }: { fundador: FundadorVista | null }) {
  const [plan, setPlan] = useState<Plan>('vitalicia');
  const limite = fundador ? `Son ${fundador.plazas} plazas, compartidas entre la app y la carta QR${fundador.hasta ? `, hasta el ${fundador.hasta}` : ''}.` : '';
  const rango = (t: (typeof M.tramos)[number]) => `Hasta ${miles(t.hastaVentas)} € de ventas o ${miles(t.hastaPedidos)} pedidos al mes por su app`;
  const topes = (p: 'basico' | 'ampliado' | 'sala') => { const t = Q[p].topes; return `${t.productos} platos, ${t.mesas} mesas y ${t.camareros} ${Number(t.camareros) === 1 ? 'camarero' : 'camareros'}`; };
  return (
    <PlanCtx.Provider value={{ plan, setPlan }}>
      <Indice items={[
        { id: 'vender-signature', n: 'App de pedidos Signature', cat: 'signatureQr', gancho: 'Su propia app, sin comisión por pedido.', cobras: `Cobras ${eur(B.pagoUnico)} de alta, más cuota`, base: B.pagoUnico },
        { id: 'vender-carta', n: 'Carta digital QR', cat: 'signatureQr', gancho: 'La salida cuando el local dice «todavía no».', cobras: `Cobras ${eur(Q.ampliado.mensual)}/mes en el plan Local`, base: Q.ampliado.mensual, u: '/mes' },
        { id: 'vender-marcas', n: 'Marcas de comida a domicilio', cat: 'marcas', gancho: 'Una marca nueva en la cocina que ya tienen.', cobras: `Cobras ${eur(R.primera)} por la primera, más cuota`, base: R.primera },
        { id: 'vender-experience', n: 'Experience', cat: 'experienceAuditoria', gancho: 'Una noche con entradas en su día flojo.', cobras: `Cobras ${eur(X.primeraVez.precio)} por el primer evento`, base: X.primeraVez.precio },
        { id: 'vender-auditoria', n: 'Auditoría de canales', cat: 'experienceAuditoria', gancho: 'El diagnóstico que abre la conversación.', cobras: `Cobras ${eur(AUDITORIA_CANALES.precioOferta)}, pago único`, base: AUDITORIA_CANALES.precioOferta },
      ]} />

      <div className="mt-8 space-y-8 md:mt-12 md:space-y-12">
        <Ficha id="vender-signature" mes={MENSUALIDAD_SIGNATURE} n={1} cat="signatureQr" nombre="App de pedidos Signature" gancho="Su propia app, sin comisión por pedido."
          que="El restaurante tiene una app con su nombre, sus colores y su carta. Sus clientes piden en mesa, para recoger o a domicilio y pagan con tarjeta en la cuenta del local. Incluye club de puntos y panel de cocina, y la app es suya."
          para={['Pizzerías', 'Hamburgueserías', 'Kebabs y asadores', 'Locales con reparto', 'Comida para llevar']}
          senal="bolsas de Glovo, Uber Eats o Just Eat en la barra. Ya vende a domicilio y deja entre el 15 y el 35 % de cada pedido en las plataformas."
          no="un bar de barrio sin reparto ni pedidos para llevar. A ese le sirve la carta QR."
          pasos={[
            ['Haz la cuenta con él', 'Pregúntale cuántos pedidos hace al mes, su ticket medio y qué comisión paga. La cifra sale de sus propios números.'],
            ['Enséñale una app funcionando', 'Abre Seven Food Fries o Wing Boss en su móvil y deja que la recorra como un cliente.'],
            ['Mándale la propuesta y el enlace de pago', 'Los dos salen de Mi Agencia. Puede pagar el alta de una vez o en dos pagos.'],
            ['La app se monta desde la fábrica', `DKitchen pone la técnica. El diseño lo haces tú con la IA, si superas su formación, o lo encargas al estudio por ${eur(LICENCIA.disenoEstudio.app)}.`],
          ]}
          visual={<Telefono pie="Bokadipan, hecha con Signature"><PantallaDesplazable id="bokadipan" alt="App de pedidos de Bokadipan en el móvil" /></Telefono>}
          lado={<><Cuenta cat="signatureQr" titulo="Un cliente a precio normal, si sigue todo el primer año" total={B.pagoUnico + CUOTAS_ANO * M.mensual} cuenta={`${eur(B.pagoUnico)} de alta y ${CUOTAS_ANO} cuotas de ${eur(M.mensual)}. Es una suma de tarifas, no una previsión de ingresos.`} />
          {fundador && <Cuenta cat="signatureQr" titulo="El mismo cliente, a precio Fundador" total={FS.entrada + CUOTAS_ANO * FS.mensual} cuenta={`${eur(FS.entrada)} de alta y ${CUOTAS_ANO} cuotas de ${eur(FS.mensual)}.`} />}</>}>
          <Tabla titulo="Alta, se cobra una vez" cat="signatureQr" filas={[
            { t: 'Alta en un solo pago', d: `Incluye los ${M.mesesGratis} primeros meses de cuota`, n: B.pagoUnico },
            { t: `Alta en ${B.fraccionado.cuotas} pagos`, d: `${B.fraccionado.cuotas} pagos de ${eur(B.fraccionado.importeCuota)}, con un mes entre ellos`, n: B.fraccionado.cuotas * B.fraccionado.importeCuota },
          ]} />
          <Tabla titulo={`Cuota mensual, desde el mes ${M.empiezaEnMes}`} cat="signatureQr" filas={[
            ...M.tramos.map((t) => ({ t: t.nombre, d: rango(t), n: t.cuota, u: '/mes' })),
            { t: 'A medida', d: `Por encima de esas cifras o con varios locales (${eur(M.aMedida.porLocalAdicional)} más por local)`, n: M.aMedida.desde, u: '/mes', desde: true },
          ]} />
          {fundador && <Oferta titulo="Precio Fundador" cat="signatureQr" texto={`Alta más barata y cuota rebajada el primer año. ${limite}`} filas={[
            { t: 'Alta Fundador', d: 'Solo en un pago', n: FS.entrada, antes: eur(B.pagoUnico) },
            { t: 'Cuota del primer año', d: `Del mes ${M.empiezaEnMes} al ${FS.meses}; después, su tarifa normal`, n: FS.mensual, u: '/mes', antes: eur(M.mensual) },
          ]} pie="Tu porcentaje no cambia con la oferta: te quedas la misma parte de un precio más bajo." />}
        </Ficha>

        <Ficha id="vender-carta" mes={fundador ? MENSUALIDAD_CARTA : { ...MENSUALIDAD_CARTA, momentos: MENSUALIDAD_CARTA.momentos.filter((m) => m.cuando !== 'Cada 3 meses') }} n={2} cat="signatureQr" nombre="Carta digital QR" gancho="La salida cuando el local dice «todavía no»."
          que="El comensal escanea el QR de la mesa y ve la carta con fotos, precios y alérgenos. El negocio sube la foto de su carta, la IA la monta y, desde entonces, cambia un precio en segundos desde el móvil. Reservas, aviso al camarero y conexión con su TPV van incluidos, con límites según el plan."
          para={['Bares', 'Cafeterías', 'Restaurantes', 'Terrazas', 'Chiringuitos']}
          senal="una carta en papel con precios tachados, un PDF que hay que ampliar o camareros que repiten los alérgenos en cada mesa."
          pasos={[
            ['Prepara la demo antes de entrar', 'Mi Agencia la monta con la carta y el logo del local. Llegas con su carta hecha, no con un folleto.'],
            ['Enséñasela en su propio móvil', 'Que vea sus platos y cómo se cambia un precio al momento. Esa es la venta.'],
            [`Si aún no está listo para su app: plan Local a ${eur(QR_MENU.primerMes)}`, 'Es lo que paga el primer mes, sin permanencia. Le mandas el enlace y paga desde el móvil.'],
            ['Imprime el QR y vuelve a verlo', 'El QR se imprime una sola vez. Cuando confíe en ti, le ofreces su propia app.'],
          ]}
          visual={<CartaViva />}
          lado={<Tabla titulo="Extras, se cobran una vez" cat="signatureQr" filas={[
            { t: 'Puesta a punto', d: 'Se le deja la carta montada', n: SERVICIOS_QR.puestaAPunto },
            { t: 'Puesta a punto de bienvenida', d: 'Solo si la pide justo después de su primer pago', n: SERVICIOS_QR.puestaAPuntoBienvenida, antes: eur(SERVICIOS_QR.puestaAPunto) },
            { t: 'Idioma extra', d: 'La carta traducida, por idioma', n: SERVICIOS_QR.idiomaExtra },
            { t: `Bono de ${SERVICIOS_QR.imagenesBonoIa} imágenes con IA`, d: `Las ${SERVICIOS_QR.imagenesGratisIa} primeras son gratis`, n: SERVICIOS_QR.bonoIa },
          ]} />}>
          <Tabla titulo="Cuota mensual, sin permanencia" cat="signatureQr" filas={[
            { t: 'Plan Carta', d: `${topes('basico')}, en español`, n: Q.basico.mensual, u: '/mes' },
            { t: 'Plan Local, el recomendado', d: `${topes('ampliado')}. Suma pedido desde la mesa, inglés, QR con su logo y reseñas de Google`, n: Q.ampliado.mensual, u: '/mes' },
            { t: 'Plan Sala', d: `${topes('sala')}. Todo lo de Local y un tercer idioma`, n: Q.sala.mensual, u: '/mes' },
          ]} />
          <Oferta titulo={`Primer mes a ${eur(QR_MENU.primerMes)}`} cat="signatureQr" texto="Solo en el plan Local. El dueño prueba sin riesgo y tú entras en el local: lo que ganas llega con las cuotas siguientes." filas={[
            { t: 'Primer mes del plan Local', n: QR_MENU.primerMes, antes: eur(Q.ampliado.mensual) },
            { t: 'Desde el segundo mes', n: Q.ampliado.mensual, u: '/mes' },
          ]} />
          {fundador && <Oferta titulo="Precio Fundador en el plan Sala" cat="signatureQr" texto={`${eur(FUNDADOR.mensual)} al mes en lugar de ${eur(Q.sala.mensual)}, sin fecha de fin mientras siga en Sala y al corriente de pago. ${limite}`} filas={[
            { t: 'Cuota cada 3 meses', d: `Equivale a ${eur(FUNDADOR.mensual)} al mes`, n: FUNDADOR.trimestre, antes: eur(Q.sala.mensual * 3) },
          ]} />}
          <Cuenta cat="signatureQr" titulo="Un cliente del plan Local, si sigue todo el primer año" total={QR_MENU.primerMes + 11 * Q.ampliado.mensual} cuenta={`Primer mes a ${eur(QR_MENU.primerMes)} y 11 cuotas de ${eur(Q.ampliado.mensual)}. Es una suma de tarifas, no una previsión de ingresos.`} />
        </Ficha>

        <Ficha id="vender-marcas" mes={MENSUALIDAD_MARCAS} n={3} cat="marcas" nombre="Marcas de comida a domicilio" gancho="Una marca nueva en la cocina que ya tienen."
          que="Seis marcas de comida desarrolladas y documentadas: nombre, carta, precios, proveedores, escandallos, guías de cocina y packaging. El local la cocina con su equipo y la vende a domicilio."
          para={['Restaurantes con horas muertas', 'Cocinas con capacidad libre', 'Bares con cocina', 'Dark kitchens']}
          senal="una cocina parada entre servicios o un dueño que quiere vender más a domicilio sin abrir otro local."
          pasos={[
            ['Mira su cocina y su zona', 'Qué equipo tiene, qué horas le sobran y qué comida falta en el reparto de su barrio.'],
            ['Elegid juntos la marca', 'Tres de las seis ya tienen su app en línea: Seven Food Fries, Wing Boss y Bokadipan. Que las pruebe como un cliente.'],
            ['Enséñale los números del plato', 'Los escandallos ya están hechos: lo que cuesta cada receta y a cuánto se vende.'],
            ['Empieza por una', 'Cuando funcione, la segunda y la tercera le salen más baratas.'],
          ]}
          visual={<CocinaMultimarca />}>
          <Tabla titulo="Desarrollo, se cobra una vez por marca" cat="marcas" filas={[{ t: 'Primera marca', d: 'Precio normal', n: R.primera }]} />
          <Oferta titulo="Cada marca que suma le cuesta menos" cat="marcas" texto="El descuento se calcula por local y se aplica desde la segunda marca." filas={[
            { t: 'Segunda marca', d: `Un ${Math.round((1 - R.segunda / R.primera) * 100)} % menos`, n: R.segunda, antes: eur(R.primera) },
            { t: 'Tercera y siguientes', d: `Un ${Math.round((1 - R.terceraEnAdelante / R.primera) * 100)} % menos cada una`, n: R.terceraEnAdelante, antes: eur(R.primera) },
          ]} />
          <MatrizMarcas />
          <p className="mt-5 text-sm leading-relaxed text-niebla">La publicidad de lanzamiento de cada marca la paga el local aparte. Tu parte es menor que en las apps porque las marcas son propiedad de DKitchen.</p>
        </Ficha>

        <Ficha id="vender-experience" mes={MENSUALIDAD_EXPERIENCE} mesTab="Cómo se paga" n={4} cat="experienceAuditoria" nombre="Experience" gancho="Una noche con entradas en su día flojo."
          que="Un evento diseñado de principio a fin: formato, web de venta de entradas, QR de acceso y campaña de anuncios. El local elige entre 7 formatos, cocina y recibe toda la taquilla en su cuenta, sin comisión por entrada."
          para={['Restaurantes con salón', 'Bodegas', 'Terrazas', 'Gastrobares', 'Hoteles']}
          senal="el salón vacío entre semana, o un local con buena cocina que no sabe cómo llenar los martes."
          pasos={[
            ['Abre con una pregunta', '«¿Qué hace los martes con ese salón?». Deja que te lo cuente.'],
            ['Elegid formato, fecha y aforo', 'Maridaje, mesa del chef, brunch, taller, afterwork… Se los enseñas en la web.'],
            ['Cobra la tarifa del evento', 'Es fija y la conoce desde el principio. El presupuesto de anuncios lo pone el local.'],
            ['Propón la siguiente fecha', 'Repetir le cuesta menos, y tú vuelves a cobrar tu parte.'],
          ]}
          visual={<div className="mx-auto grid max-w-[400px] grid-cols-2 gap-3"><Cartel slug="noche-de-maridaje" alt="Noche de maridaje" /><Cartel slug="mesa-del-chef" alt="Mesa del chef" className="translate-y-6" /><Cartel slug="brunch-de-domingo" alt="Brunch de domingo" /><Cartel slug="afterwork-con-musica" alt="Afterwork con música" className="translate-y-6" /><div className="h-6" /></div>}
          lado={<><Cuenta cat="experienceAuditoria" titulo="Un local que hace un evento y lo repite dos veces" total={X.primeraVez.precio + 2 * X.reuso.precio} cuenta={`${eur(X.primeraVez.precio)} del primero y ${eur(X.reuso.precio)} por cada repetición. Es una suma de tarifas, no una previsión de ingresos.`} />
          <a href="#experience" className="mt-6 inline-flex min-h-[44px] items-center font-semibold text-vino underline underline-offset-4">Ver los 7 formatos y cómo se montan</a></>}>
          <Tabla titulo="Precio normal, por evento" cat="experienceAuditoria" filas={[
            { t: 'Primer evento', d: 'Cliente nuevo, cualquiera de los 7 formatos', n: X.primeraVez.precio },
            { t: 'Evento nuevo', d: 'Ya hizo uno y quiere otro formato', n: X.nuevoEvento.precio },
            { t: 'Repetir el mismo evento', d: 'El mismo formato en otra fecha', n: X.reuso.precio },
          ]} />
          <Oferta titulo="Precio para quien ya es cliente" cat="experienceAuditoria" texto="Premia al local que ya trabaja contigo. Se aplica siempre que cumpla la condición." filas={[
            { t: 'Primer evento con Carta QR activa', d: 'Para quien ya te paga la carta', n: X.primeraParaClienteQr.precio, antes: eur(X.primeraVez.precio) },
            { t: 'Repetir, cliente habitual', d: 'Con más de 2 eventos ya hechos', n: X.reusoFidelizado.precio, antes: eur(X.reuso.precio) },
          ]} />
        </Ficha>

        <Ficha id="vender-auditoria" mes={MENSUALIDAD_AUDITORIA} mesTab="Cómo se paga" n={5} cat="experienceAuditoria" nombre="Auditoría de canales" gancho="El diagnóstico que abre la conversación."
          que="Un informe que enseña al dueño dónde pierde clientes: su ficha de Google, sus reseñas, sus fotos, su posición en la zona, sus redes y la rentabilidad de su carta. Se le explica en una reunión, con lo que debe arreglar primero."
          para={['Cualquier local', 'Dueños desconfiados', 'Quien no quiere «otra app»']}
          senal="reseñas sin contestar, horarios mal puestos en Google o fotos de hace cinco años."
          pasos={[
            ['Búscalo en Google delante de él', 'Enséñale una reseña sin responder o un horario equivocado. Lo ve en diez segundos.'],
            ['Ofrécele el informe completo', 'Cuesta poco y no le obliga a nada más.'],
            ['Repasadlo juntos', 'Punto por punto, ordenado por lo que más le afecta.'],
            ['Propón lo que el informe pide', 'Si la carta está anticuada, la QR. Si se le van las comisiones, la app. Si el martes está vacío, un evento.'],
          ]}
          visual={<InformeVivo />}>
          <Tabla titulo="Precio normal, pago único" cat="experienceAuditoria" filas={[{ t: 'Auditoría completa', d: 'Informe y reunión, sin oferta', n: AUDITORIA_CANALES.precioAncla }]} />
          <Oferta titulo="Precio de oferta, el vigente" cat="experienceAuditoria" texto="Es lo que cobras ahora. Está pensado para abrir la puerta: el negocio viene después, con el producto que necesite." filas={[
            { t: 'Auditoría completa', d: 'El mismo informe y la misma reunión', n: AUDITORIA_CANALES.precioOferta, antes: eur(AUDITORIA_CANALES.precioAncla) },
          ]} />
        </Ficha>
      </div>

      <Aparecer className="mt-8 rounded-[30px] border border-linea bg-crema p-6 sm:p-8 md:mt-12">
        <p className="font-display text-2xl font-semibold">Cómo leer estas cifras</p>
        <div className="mt-4 grid gap-5 text-[15px] leading-relaxed text-grafito md:grid-cols-3 md:gap-8">
          <p><strong className="text-tinta">Cobras tú.</strong> El local te paga en tu propia pasarela y le facturas tú. DKitchen te factura su parte una vez al mes.</p>
          <p><strong className="text-tinta">Mismos precios para todos.</strong> Son los oficiales y públicos. Las ofertas las publica DKitchen y valen para todos los licenciados por igual.</p>
          <p><strong className="text-tinta">Sin IVA.</strong> Importes antes de IVA, de las comisiones de tu pasarela y de los gastos de tu actividad. No son una promesa de ingresos.</p>
        </div>
      </Aparecer>
    </PlanCtx.Provider>
  );
}
