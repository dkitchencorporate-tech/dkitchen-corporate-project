import { AUDITORIA_CANALES, BASE_OPERATIVA, CUOTA_MARCA_MENSUAL, DARK_KITCHEN, EXPERIENCE, FUNDADOR, LICENCIA, precioVitalicia } from '@/lib/pricing-config';

const eur2 = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/**
 * Productos de pago directo (29/09/2026). Cada uno tiene su página en
 * /pagar/<id> que explica qué compras, qué pagas y qué pasa después, y cobra
 * al momento en nuestro checkout (/pago, Stripe). El precio sale SIEMPRE de pricing-config.
 * `metadataPago` es el `producto` que ya entiende el webhook.
 */
/** Tarifa de un producto según el caso del cliente. El servidor comprueba que le toca (src/lib/tarifas-cliente.ts). */
export interface TarifaPago { id: string; nombre: string; cuando: string; precio: number; /** Cómo se llama en la factura. */ factura?: string }

const X = EXPERIENCE.tarifas, R = DARK_KITCHEN.rutaB, CM = CUOTA_MARCA_MENSUAL.tabla;

export interface ProductoPago {
  id: string;
  metadataPago: string;
  nombre: string;
  titular: string;
  resumen: string;
  precio: number;
  nota: string;
  incluye: string[];
  despues: [string, string][];
  garantias: string[];
  volver: { href: string; t: string };
  /**
   * Mientras el producto se termina de construir (07/10/2026, decisión de
   * karc0): en lugar de cobrar, la página muestra un registro sin pago y
   * explica qué pasa después. Si existe, no se pinta el botón de pago.
   */
  registro?: { despues: [string, string][] };
  /** El precio ya lleva el IVA (licencia, 09/12): se muestra y se cobra con IVA incluido. */
  ivaIncluido?: boolean;
  /** Cobro mensual recurrente (licencia Pro). */
  mensual?: boolean;
  /** Tarifas según el caso del cliente (10/12): la primera es la de por defecto. */
  tarifas?: TarifaPago[];
  /** Hay que elegir una marca del catálogo (src/lib/marcas-data.ts). */
  eligeMarca?: boolean;
  /** Contrato que se puede leer antes de pagar (/documentos/contrato?modelo=…). */
  contrato?: string;
  /** Formulario de dudas (#solicitud-<interes>); por defecto, el id del producto. */
  interes?: string;
  /** Texto del campo «negocio» del formulario de pago. */
  etiquetaNegocio?: string;
}

export const PRODUCTOS_PAGO: Record<string, ProductoPago> = {
  /**
   * Agencia DKitchen · licencia vitalicia (oferta v6, 09/12/2026). Precio CON IVA INCLUIDO y decidido
   * por el servidor según la fecha (lanzamiento hasta el 31/01/2027). Se oculta en modo licenciado (?v=).
   * Al pagar se crea sola la licencia con su acceso a Mi Agencia (0135).
   */
  licencia: {
    id: 'licencia', metadataPago: 'licencia', nombre: 'Agencia DKitchen · Licencia vitalicia',
    titular: 'Tu agencia de apps para restaurantes. Un solo pago, sin cuota fija.',
    resumen: 'Acceso de por vida a Mi Agencia, la fábrica de apps, todos los productos, la Academia y el contenido para vender. Te quedas el 60 % de cada app y carta QR que vendas.',
    get precio() { return precioVitalicia(); },
    get nota() {
      return precioVitalicia() === LICENCIA.vitalicia.lanzamiento
        ? `Pago único · IVA incluido · precio de lanzamiento hasta el ${LICENCIA.vitalicia.finLanzamiento} (desde el 1/2/2027, ${eur2(LICENCIA.vitalicia.normal)})`
        : 'Pago único · IVA incluido';
    },
    ivaIncluido: true, contrato: 'licencia', interes: 'emprende', etiquetaNegocio: 'Nombre comercial o tu nombre',
    incluye: ['Acceso de por vida a Mi Agencia, la fábrica de apps y todos los productos', 'Tu código, tu enlace y tu QR personales',
      'Academia (8 niveles), Plan Primer Cliente y contenido para vender ya hecho', 'Motor de vídeo, IA de soporte 24/7 y actualizaciones sin coste',
      `Reuniones cada 15 días y soporte con una persona durante ${LICENCIA.acompanamientoMeses} meses (después, mientras tengas 1 cliente activo)`,
      `Reparto: te quedas el ${LICENCIA.reparto.vitalicia.signatureQr} % en apps y cartas QR, el ${LICENCIA.reparto.vitalicia.marcas} % en marcas y el ${LICENCIA.reparto.vitalicia.experienceAuditoria} % en Experience y Auditoría`],
    despues: [['Al momento', 'Recibes la confirmación, tu factura y tu contrato con tus datos en tu correo.'], ['En unos minutos', 'Te llegan tus accesos: Mi Agencia, tu zona privada, con la Academia, tu código y tu enlace personal.'], ['En la puesta en marcha', 'Activas tu cobro con Stripe (unos 20 minutos), añades tus datos fiscales y avanzas en la Academia a tu ritmo.']],
    garantias: [`Garantía de ${LICENCIA.garantiaDias} días sin preguntas`, 'Pago seguro gestionado por Stripe', 'Contrato y factura en tu correo'],
    volver: { href: '/emprende', t: 'Volver a Agencia DKitchen' },
  },
  /** Agencia DKitchen · licencia mensual Pro (09/12): 10 puntos más de reparto; los 20 primeros, 2 cuotas al 50 %. */
  'licencia-pro': {
    id: 'licencia-pro', metadataPago: 'licencia-pro', nombre: 'Agencia DKitchen · Licencia mensual Pro',
    titular: 'Todo lo de la vitalicia y 10 puntos más de reparto en todo lo que vendas.',
    resumen: 'Para quien vende a buen ritmo y prefiere una cuota fija a cambio de llevarse más de cada venta. Sin permanencia: la cancelas cuando quieras.',
    precio: LICENCIA.pro.mensual,
    nota: `Cada mes · IVA incluido · sin permanencia · los ${LICENCIA.pro.primeros} primeros pagan sus 2 primeras cuotas al 50 %`,
    ivaIncluido: true, mensual: true, contrato: 'licencia', interes: 'emprende', etiquetaNegocio: 'Nombre comercial o tu nombre',
    incluye: ['Todo lo de la licencia vitalicia mientras la tengas activa',
      `Reparto: te quedas el ${LICENCIA.reparto.pro.signatureQr} % en apps y cartas QR, el ${LICENCIA.reparto.pro.marcas} % en marcas y el ${LICENCIA.reparto.pro.experienceAuditoria} % en Experience y Auditoría`,
      `Solo los ${LICENCIA.pro.primeros} primeros: asesoría personal 1 a 1 hasta que cierres tu primer cliente`,
      `Solo los ${LICENCIA.pro.primeros} primeros: tus 2 primeras cuotas al ${LICENCIA.pro.descuentoPct} %`,
      `Si cancelas, tienes ${LICENCIA.cancelacionProDias} días para reactivarla, pasarte a la vitalicia o traspasar tu cartera`],
    despues: [['Al momento', 'Recibes la confirmación, tu factura y tu contrato con tus datos en tu correo.'], ['En unos minutos', 'Te llegan tus accesos: Mi Agencia, tu zona privada, con la Academia, tu código y tu enlace personal.'], ['Cada mes', 'Se renueva sola el mismo día. La cancelas cuando quieras, sin permanencia.']],
    garantias: [`Garantía de ${LICENCIA.garantiaDias} días sin preguntas en el primer pago`, 'Pago seguro gestionado por Stripe', 'Sin permanencia'],
    volver: { href: '/emprende', t: 'Volver a Agencia DKitchen' },
  },
  auditoria: {
    id: 'auditoria', metadataPago: 'auditoria', nombre: 'Auditoría de canales',
    titular: 'Descubre dónde estás perdiendo clientes.',
    resumen: 'Revisamos uno a uno tu ficha de Google, tus reseñas, tus redes y tu carta, y te decimos qué arreglar primero.',
    precio: AUDITORIA_CANALES.precioOferta, nota: 'Pago único · sin suscripción',
    incluye: ['Tu ficha de Google: datos, horarios y categorías', 'Tus reseñas: cuáles responder y cómo', 'Tus fotos y tu posición en tu zona', 'Rentabilidad de tu carta con escandallo', 'Informe con las mejoras ordenadas por impacto', 'Reunión 1 a 1 para explicártelo'],
    despues: [['Al momento', 'Recibes la confirmación del pago en tu correo.'], ['En 24 horas laborables', 'Te escribimos para fijar la reunión y pedirte lo que necesitemos.'], ['En la reunión', 'Te entregamos el informe y lo repasamos contigo punto por punto.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Factura a nombre de tu negocio', 'Revisado por una persona, no por una IA'],
    volver: { href: '/auditoria', t: 'Volver a Auditoría' },
  },
  signature: {
    id: 'signature', metadataPago: 'nucleo-operativo', nombre: 'DKitchen Signature',
    titular: 'Tu propia app de pedidos, con tu marca.',
    resumen: 'Tus clientes piden y pagan en tu app, sin comisiones por pedido. La montamos sobre una base que ya funciona en negocios reales.',
    precio: BASE_OPERATIVA.pagoUnico, nota: `Pago único · después ${BASE_OPERATIVA.mantenimiento.mensual} €/mes desde el mes ${BASE_OPERATIVA.mantenimiento.empiezaEnMes}`,
    incluye: ['App instalable con tu marca, tus colores y tu carta', 'Pedidos en mesa, para recoger y a domicilio',
      'Cobro con tu propia cuenta: Stripe, SumUp, Revolut Pay o Redsys', 'Club de fidelización con puntos y premios', 'Panel para gestionar pedidos y carta', `${BASE_OPERATIVA.mantenimiento.mesesGratis} meses de mantenimiento incluidos`, 'Sin comisión por pedido'],
    despues: [['Al momento', 'Recibes la confirmación del pago y el contrato en tu correo.'], ['En 24 horas laborables', 'Te llamamos para recoger tu marca, tu carta y tus fotos.'], ['Primera versión', 'Te enseñamos tu app funcionando para que pidas cambios.'], ['Publicación', 'Tu app queda publicada con tu dominio y empiezas a vender.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Contrato y factura', 'La app y los datos de tus clientes son tuyos'],
    volver: { href: '/signature', t: 'Volver a Signature' },
  },
  /** Signature Fundador (0070): solo con el programa abierto (lo comprueba /api/pagar contra la base). */
  'signature-fundador': {
    id: 'signature-fundador', metadataPago: 'nucleo-operativo', nombre: 'DKitchen Signature · Fundador',
    titular: 'Tu propia app de pedidos, a precio de fundador.',
    resumen: `Las mismas condiciones de Signature con el precio de las primeras ${FUNDADOR.plazas} plazas: entrada de ${FUNDADOR.signature.entrada} € en lugar de ${BASE_OPERATIVA.pagoUnico} € y mantenimiento a ${FUNDADOR.signature.mensual} €/mes el primer año.`,
    precio: FUNDADOR.signature.entrada,
    nota: `Pago único · ${BASE_OPERATIVA.mantenimiento.mesesGratis} meses de mantenimiento incluidos · después ${FUNDADOR.signature.mensual} €/mes hasta cumplir el primer año y luego la tarifa de tu tramo (desde ${BASE_OPERATIVA.mantenimiento.mensual} €/mes)`,
    incluye: ['App instalable con tu marca, tus colores y tu carta', 'Pedidos en mesa, para recoger y a domicilio',
      'Cobro con tu propia cuenta: Stripe, SumUp, Revolut Pay o Redsys', 'Club de fidelización con puntos y premios', 'Panel para gestionar pedidos y carta', `${BASE_OPERATIVA.mantenimiento.mesesGratis} meses de mantenimiento incluidos`, 'Sin comisión por pedido', `Plaza de fundador: ${FUNDADOR.plazas} plazas compartidas o ${FUNDADOR.dias} días, lo primero que llegue`],
    despues: [['Al momento', 'Recibes la confirmación del pago y el contrato en tu correo.'], ['En 24 horas laborables', 'Te llamamos para recoger tu marca, tu carta y tus fotos.'], ['Primera versión', 'Te enseñamos tu app funcionando para que pidas cambios.'], ['Publicación', 'Tu app queda publicada con tu dominio y empiezas a vender.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Contrato y factura', 'La app y los datos de tus clientes son tuyos'],
    volver: { href: '/signature', t: 'Volver a Signature' },
  },
  experience: {
    id: 'experience', metadataPago: 'experience', nombre: 'DKitchen Experience',
    titular: 'Tu evento, llave en mano.',
    resumen: 'Diseñamos el formato, la web de reservas y la comunicación del evento para llenar ese día que te cuesta.',
    precio: X.primeraVez.precio, nota: 'Pago único por evento · 0 % de comisión sobre la taquilla',
    tarifas: [
      { id: 'primera', nombre: 'Mi primer evento', cuando: 'Cualquiera de los 7 formatos', precio: X.primeraVez.precio, factura: 'primer evento' },
      { id: 'cliente-qr', nombre: 'Mi primer evento y tengo la Carta QR', cuando: 'Con tu Carta QR activa', precio: X.primeraParaClienteQr.precio, factura: 'primer evento, cliente de Carta QR' },
      { id: 'otro-formato', nombre: 'Otro formato', cuando: 'Ya hiciste un evento y quieres uno distinto', precio: X.nuevoEvento.precio, factura: 'evento de otro formato' },
      { id: 'repetir', nombre: 'Repetir un evento', cuando: 'El mismo formato, en una fecha nueva', precio: X.reuso.precio, factura: 'evento repetido en otra fecha' },
      { id: 'fidelizado', nombre: 'Ya he hecho más de dos', cuando: 'Desde tu cuarto evento', precio: X.reusoFidelizado.precio, factura: 'evento de cliente habitual' },
    ],
    incluye: ['Uno de nuestros 7 formatos, elegido contigo', 'Web del evento con venta de entradas', 'QR de entrada único por asistente', 'Anuncios gestionados (el presupuesto de anuncios lo pones tú)', 'El 100 % de la taquilla es tuyo'],
    despues: [['Al momento', 'Te creamos tu zona de Experience (te llega el correo para fijar tu contraseña): allí nos cuentas tu evento en 5 minutos.'], ['Cuando tú elijas', 'Agendas la llamada de arranque desde tu zona; en el día 3, el concepto para que lo apruebes.'], ['En unas 3 semanas', 'Tu evento queda listo: web, entradas y anuncios en marcha.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Factura a nombre de tu negocio', 'Sin comisión sobre tus entradas'],
    volver: { href: '/experience', t: 'Volver a Experience' },
  },
  /** Marcas de comida a domicilio (10/12): el desarrollo, una vez por marca. Precio por el orden de la marca en ese local. */
  marca: {
    id: 'marca', metadataPago: 'marca', nombre: 'Marca de comida a domicilio',
    titular: 'Una marca nueva en la cocina que ya tienes.',
    resumen: 'Eliges una marca del catálogo, ya desarrollada y documentada, y la ponemos en marcha en tu local con su propia app de pedidos.',
    precio: R.desarrolloPorMarca.primera,
    nota: `Pago único por marca · después, desde ${CM['1-2'].bajo} €/mes cuando la marca esté activa`,
    tarifas: [
      { id: 'primera', nombre: 'Mi primera marca', cuando: 'La primera de este local', precio: R.desarrolloPorMarca.primera, factura: 'primera marca del local' },
      { id: 'segunda', nombre: 'Segunda marca', cuando: 'El local ya tiene una', precio: R.desarrolloPorMarca.segunda, factura: 'segunda marca del local' },
      { id: 'tercera', nombre: 'Tercera o más', cuando: 'El local ya tiene dos o más', precio: R.desarrolloPorMarca.terceraEnAdelante, factura: 'tercera marca del local o posterior' },
    ],
    eligeMarca: true, interes: 'marcas', etiquetaNegocio: 'Nombre de tu local',
    incluye: ['La carta de la marca con sus precios de referencia', 'Recetas, escandallos y guías de cocina', 'Proveedores y packaging ya definidos', 'La app de pedidos de la marca, sin comisión por pedido',
      'El uso de la marca en tu local mientras su cuota mensual esté activa (la marca sigue siendo de DKitchen)', `La publicidad va aparte y la pagas tú: unos ${R.marketingPorMarca} € por marca`],
    despues: [['Al momento', 'Recibes la confirmación del pago, tu factura y tu contrato en tu correo.'], ['En 24 horas laborables', 'Te llamamos para revisar tu cocina, tu equipo y tu zona de reparto.'], ['Cuando la marca esté activa', 'Te enviamos el enlace de su cuota mensual. Hasta entonces no pagas nada más.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Factura a nombre de tu negocio', 'Sin comisión por pedido'],
    volver: { href: '/marcas', t: 'Volver a Marcas' },
  },
  /** Cuota mensual de una marca ya activa (10/12). Empieza en el nivel más bajo de ventas; el precio por marca baja con 3 y con 6. */
  'marca-cuota': {
    id: 'marca-cuota', metadataPago: 'marca-cuota', nombre: 'Cuota mensual de tu marca',
    titular: 'Tu marca ya está activa. Esta es su cuota.',
    resumen: 'La cuota mantiene la marca funcionando en tu local: su uso, su app de pedidos, el mantenimiento y el soporte.',
    precio: CM['1-2'].bajo, mensual: true,
    nota: 'Cada mes, por marca activa · sin comisión por pedido · sin permanencia',
    tarifas: [
      { id: 'hasta-2', nombre: 'Una o dos marcas activas', cuando: 'Contando esta', precio: CM['1-2'].bajo },
      { id: 'de-3-a-5', nombre: 'De tres a cinco marcas activas', cuando: 'Contando esta', precio: CM['3-5'].bajo },
      { id: 'desde-6', nombre: 'Seis marcas activas o más', cuando: 'Contando esta', precio: CM['6+'].bajo },
    ],
    eligeMarca: true, interes: 'marcas', etiquetaNegocio: 'Nombre de tu local (igual que en la compra)',
    incluye: ['El uso de la marca en tu local', 'Su carta y su app de pedidos, en línea a todas horas', 'Mantenimiento, copias de seguridad y mejoras', 'Soporte con IA a todas horas y con personas para las incidencias',
      `Empiezas en el nivel más bajo, el de menos de ${CUOTA_MARCA_MENSUAL.tramosVolumen[0].hasta.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)} € al mes. Solo cambia si la marca vende más en su app, y te avisamos antes`],
    despues: [['Al momento', 'Recibes la confirmación y tu factura en tu correo.'], ['Cada mes', 'La cuota se carga sola en tu tarjeta el mismo día.'], ['Si sumas más marcas', 'Al llegar a tres y a seis activas, baja el precio de todas.']],
    garantias: ['Pago seguro gestionado por Stripe', 'Factura a nombre de tu negocio', 'Sin permanencia'],
    volver: { href: '/marcas', t: 'Volver a Marcas' },
  },
};

/** Productos que el webhook trata con el aviso genérico (sin tubería propia). */
export const PRODUCTOS_WEBHOOK_GENERICO = ['experience', 'licencia', 'licencia-pro', 'marca', 'marca-cuota'];
