import { AUDITORIA_CANALES, BASE_OPERATIVA, CUOTA_MARCA_MENSUAL, DARK_KITCHEN, EXPERIENCE, FUNDADOR, QR_MENU } from '@/lib/pricing-config';
import type { DatosMensualidad, Momento } from './Mensualidad';

/** Textos del bloque «La mensualidad, explicada» de cada producto (10/12/2026). Importes, siempre de pricing-config. */
const e = (n: number) => `${n.toLocaleString('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions)} €`;
const B = BASE_OPERATIVA, M = B.mantenimiento, Q = QR_MENU.planes, R = DARK_KITCHEN.rutaB.desarrolloPorMarca, X = EXPERIENCE.tarifas;

/** Igual en los cinco: la liquidación de la licencia (contrato, cláusulas 5.3 y 5.4). */
const LIQUIDACION: Momento = {
  cuando: 'Del 1 al 5', t: 'DKitchen te factura su parte',
  d: 'Una vez al mes, sobre lo que cobraste el mes anterior y sin IVA. Se carga sola en tu tarjeta y ves el detalle en Mi Agencia. Si un cliente no te paga, no debes nada por él.',
};

export const MENSUALIDAD_SIGNATURE: DatosMensualidad = {
  titulo: 'La mensualidad, explicada',
  ejemplo: { t: `Una cuota de ${e(M.mensual)}, repartida`, n: M.mensual },
  porque: 'El alta paga montar la app. La cuota paga que funcione todos los días: está encendida a todas horas, cobra pedidos, guarda datos y mejora con el tiempo. El restaurante no tiene que contratar a un informático ni pagar un hosting aparte.',
  momentos: [
    { cuando: 'Día 1', t: 'El alta', d: `Un pago de ${e(B.pagoUnico)}, o ${B.fraccionado.cuotas} de ${e(B.fraccionado.importeCuota)} con un mes entre ellos. Incluye el montaje y el pack de arranque.`, n: B.pagoUnico },
    { cuando: 'Meses 1 y 2', t: 'Cuota incluida: 0 €', d: 'Servicio completo. Ni el restaurante te paga cuota ni tú pagas nada a DKitchen por él.' },
    { cuando: `Desde el mes ${M.empiezaEnMes}`, t: 'La cuota, cada mes', d: 'Se carga sola en la tarjeta del restaurante al empezar el mes y entra en tu cuenta.', n: M.mensual, u: '/mes', desde: true },
    LIQUIDACION,
  ],
  tu: [
    ['Seguimiento', 'Hablas con el dueño, miráis juntos cómo van sus pedidos y le propones el siguiente paso.'],
    ['Ayuda del día a día', 'Dudas de uso, cambios de carta y de precios, y enseñar la app a su equipo.'],
    ['Contenido para publicar', 'Publicaciones y vídeos para que sus clientes pidan por la app. Los haces con las plantillas y el motor de vídeo de DKitchen.'],
    ['Estrategias de venta', 'Club de puntos, ofertas e ideas para sus días flojos, con las guías que DKitchen actualiza.'],
  ],
  dk: [
    ['Despliegue y alojamiento', 'La app, su base de datos y su dominio en marcha, con un objetivo de disponibilidad del 99,5 % al mes.'],
    ['Mantenimiento y seguridad', 'Copias de seguridad, protección de los datos y todo lo técnico al día.'],
    ['Mejoras en la app', 'Cada actualización y mejora de la plataforma le llega sin pagarla aparte.'],
    ['Soporte técnico', 'IA de ayuda a todas horas y personas para las incidencias. Si un fallo le impide vender, respuesta en 4 horas laborables.'],
  ],
  destacado: {
    titulo: `Por qué hay ${M.mesesGratis} meses incluidos`,
    columnas: [
      ['Para qué sirven', 'El restaurante estrena la app, su equipo aprende a usarla y sus clientes se acostumbran a pedir por ella antes de pagar la primera cuota. Es más fácil decir que sí.'],
      ['Qué incluyen', 'Lo mismo que un mes de pago: despliegue, alojamiento, mantenimiento, soporte, seguimiento, contenido y mejoras. Y el pack de arranque: revisión de su ficha de Google, carta ordenada por margen, plan para su día flojo y publicaciones de lanzamiento.'],
      ['Qué significa para ti', 'Ya has cobrado el alta. En esos dos meses no cobras cuota y tampoco debes nada a DKitchen por ese cliente. Tu ingreso mensual empieza en el mes 3.'],
    ],
  },
  notas: [
    ['¿Por qué no pagan todos lo mismo?', 'La cuota depende de lo que venda por su app. Solo sube si pasa de tramo dos meses seguidos, con 30 días de aviso, y baja sola si vende menos durante tres.'],
    ['¿Cambia con los años?', 'Una vez al año se actualiza con el IPC, igual que un alquiler. Nunca hay comisión por pedido.'],
    ['¿Y si deja de pagar la cuota?', 'Se lleva su app y sus datos a otro alojamiento. Desde entonces, el mantenimiento, el soporte y las mejoras corren de su cuenta.'],
  ],
};

export const MENSUALIDAD_CARTA: DatosMensualidad = {
  titulo: 'La mensualidad, explicada',
  ejemplo: { t: `Una cuota de ${e(Q.ampliado.mensual)} del plan Local, repartida`, n: Q.ampliado.mensual },
  porque: 'La carta vive en internet, y cada vez que alguien escanea el QR tiene que abrirse al momento y con los precios de hoy. La cuota paga eso, el panel desde el que el local la cambia y a quien le ayuda. Aquí no hay alta: se empieza directamente con la cuota.',
  momentos: [
    { cuando: 'Día 1', t: 'El primer mes', d: `En el plan Local cuesta ${e(QR_MENU.primerMes)}. En Carta y en Sala se paga la cuota normal desde el primer día.`, n: QR_MENU.primerMes },
    { cuando: 'Cada mes', t: 'La cuota de su plan', d: `${e(Q.basico.mensual)}, ${e(Q.ampliado.mensual)} o ${e(Q.sala.mensual)}, por adelantado y con cargo automático a su tarjeta. Ejemplo con el plan Local:`, n: Q.ampliado.mensual, u: '/mes' },
    { cuando: 'Cada 3 meses', t: 'Solo en el precio Fundador', d: `Paga ${e(FUNDADOR.trimestre)} por trimestre, que son ${e(FUNDADOR.mensual)} al mes.`, n: FUNDADOR.trimestre },
    LIQUIDACION,
  ],
  tu: [
    ['Puesta en marcha', 'Le ayudas a subir la carta, revisáis precios y alérgenos, e imprimís el QR.'],
    ['Ayuda del día a día', 'Cambios de platos, dudas del equipo y cómo sacar partido a reservas, sala y TPV.'],
    ['Seguimiento', 'Miráis qué se escanea y cuándo, y le avisas si le conviene otro plan.'],
    ['Contenido e ideas de venta', 'Promociones para su banner, sugerencias del día y publicaciones con el motor de vídeo de DKitchen.'],
  ],
  dk: [
    ['La carta en línea', 'Alojada, rápida y con el mismo QR siempre: cambia la carta, no el código impreso.'],
    ['Mantenimiento y seguridad', 'Copias, protección de los datos y todo lo técnico al día.'],
    ['Mejoras', 'Las novedades de su plan le llegan solas, sin pagarlas aparte.'],
    ['Soporte técnico', 'IA de ayuda a todas horas para el dueño y personas para las incidencias.'],
  ],
  destacado: {
    titulo: `Por qué aquí no hay 2 meses gratis, sino un primer mes a ${e(QR_MENU.primerMes)}`,
    columnas: [
      ['Para qué sirve', 'La carta se monta en minutos y el local la aprovecha desde el primer día: no necesita meses de arranque. Con el euro prueba sin riesgo.'],
      ['Qué incluye', 'El plan Local entero, desde el primer momento: pedido desde la mesa, aviso al camarero, reservas, dos idiomas, conexión con su TPV y soporte. Tiene 30 días de garantía.'],
      ['Qué significa para ti', `El primer mes casi no ganas, y es a propósito. Tu ingreso llega con cada cuota siguiente, mes a mes, mientras el local siga.`],
    ],
  },
  notas: [
    ['¿Hay alta?', `No se cobra. El alta, valorada en ${e(QR_MENU.setup.precio)}, va incluida siempre. Si quiere que se le deje la carta montada, es la puesta a punto.`],
    ['¿Tiene permanencia?', 'No. Se da de baja desde su panel cuando quiera y la carta sigue activa hasta que acabe lo que ha pagado.'],
    ['¿Y si se va y vuelve?', 'Su carta y sus datos se guardan 60 días, por si quiere volver o pedir una copia.'],
  ],
};

export const MENSUALIDAD_MARCAS: DatosMensualidad = {
  titulo: 'La mensualidad, explicada',
  ejemplo: { t: `Una cuota de ${e(CUOTA_MARCA_MENSUAL.tabla['1-2'].bajo)}, repartida`, n: CUOTA_MARCA_MENSUAL.tabla['1-2'].bajo },
  porque: 'El desarrollo paga poner la marca en marcha en esa cocina. La cuota paga seguir usándola: la marca es de DKitchen y el local la explota mientras está activa, con su carta en línea, su mantenimiento y su soporte.',
  momentos: [
    { cuando: 'Al empezar', t: 'El desarrollo de la marca', d: `${e(R.primera)} la primera, ${e(R.segunda)} la segunda y ${e(R.terceraEnAdelante)} desde la tercera. Se paga una vez por marca.`, n: R.primera },
    { cuando: 'Cada mes', t: 'Una cuota por marca activa', d: `Entre ${e(CUOTA_MARCA_MENSUAL.tabla['6+'].bajo)} y ${e(CUOTA_MARCA_MENSUAL.tabla['1-2'].alto)}, según la tabla de precios. Ejemplo con una marca que vende menos de 5.000 € al mes:`, n: CUOTA_MARCA_MENSUAL.tabla['1-2'].bajo, u: '/mes' },
    LIQUIDACION,
  ],
  tu: [
    ['Seguimiento', 'Miráis qué platos salen, cuáles no y qué horas se pueden aprovechar mejor.'],
    ['Ayuda del día a día', 'Dudas del equipo, cambios de carta y de precios.'],
    ['Contenido para publicar', 'Publicaciones y vídeos de la marca para su zona, con el motor de vídeo de DKitchen.'],
    ['Estrategias de venta', 'Combos, ofertas de lanzamiento y cuándo sumar la siguiente marca.'],
  ],
  dk: [
    ['El uso de la marca', 'Nombre, imagen, recetas, escandallos, proveedores y packaging, ya documentados.'],
    ['La marca en línea', 'Su carta y sus pedidos, alojados y en marcha.'],
    ['Mantenimiento y mejoras', 'Copias, seguridad y actualizaciones de la plataforma, sin pagarlas aparte.'],
    ['Soporte técnico', 'IA de ayuda a todas horas y personas para las incidencias.'],
  ],
  destacado: {
    titulo: 'Por qué la cuota cambia según el local',
    columnas: [
      ['Cuantas más marcas, menos por cada una', 'El local que trabaja con tres o con seis paga menos por marca que el que tiene una.'],
      ['Cuanto más vende, más aporta', 'Hay tres niveles según lo que venda cada marca al mes, medido en su propia app. El último es un tope: de ahí no sube.'],
      ['Aquí no hay meses incluidos', 'Los 2 meses sin cuota son de Signature. En las marcas, la cuota empieza cuando la marca se activa.'],
    ],
  },
  notas: [
    ['¿Se paga comisión por pedido?', 'No. DKitchen no se lleva un porcentaje de las ventas del local: es una cuota fija por nivel.'],
    ['¿Quién paga la publicidad?', 'El local, aparte y por cada marca. Ese dinero va a los anuncios, no a ti ni a DKitchen.'],
    ['¿Por qué aquí tu parte es menor?', 'Porque, además de la plataforma, DKitchen pone la marca y todo su desarrollo.'],
  ],
};

export const MENSUALIDAD_EXPERIENCE: DatosMensualidad = {
  titulo: 'Aquí no hay mensualidad: se paga por evento',
  ejemplo: { t: `Un primer evento de ${e(X.primeraVez.precio)}, repartido`, n: X.primeraVez.precio },
  porque: 'Un evento empieza y termina, así que el local paga una tarifa cada vez que hace uno y nada entre medias. Es un precio cerrado que conoce desde el principio.',
  momentos: [
    { cuando: 'Al contratar', t: 'La tarifa del evento', d: 'Un solo pago, antes de empezar a montarlo.', n: X.primeraVez.precio },
    { cuando: 'En otra fecha', t: 'Se paga de nuevo, más barato', d: `${e(X.reuso.precio)} si repite el formato y ${e(X.reusoFidelizado.precio)} cuando ya lleva más de dos eventos.`, n: X.reuso.precio },
    LIQUIDACION,
  ],
  tu: [
    ['Encontrar el local', 'Uno con un día flojo o con ganas de enseñar su cocina.'],
    ['Elegir con él', 'Formato, fecha, aforo y precio de la entrada.'],
    ['Cobrar y acompañar', 'Le cobras la tarifa y eres su persona de contacto hasta la noche del evento.'],
    ['Proponer la siguiente fecha', 'Repasáis cómo fue y le ofreces repetir.'],
  ],
  dk: [
    ['El formato', 'La guía del evento, de la idea al servicio.'],
    ['La web de entradas', 'Venta en línea y un QR de un solo uso por asistente para la puerta.'],
    ['El contenido', 'Piezas digitales y flyer listos para publicar.'],
    ['Los anuncios', 'La campaña, preparada y gestionada. El presupuesto lo pone el local.'],
  ],
  notas: [
    ['¿Qué queda fuera del precio?', 'El dinero que el local invierta en anuncios y la impresión de los flyers.'],
    ['¿Quién se queda la taquilla?', 'El local, entera. Las entradas se cobran en su propia cuenta, sin comisión por entrada.'],
    ['¿Cuánto se tarda?', 'Unas 3 semanas desde que se contrata hasta que está listo.'],
  ],
};

export const MENSUALIDAD_AUDITORIA: DatosMensualidad = {
  titulo: 'Aquí no hay mensualidad: es un pago único',
  ejemplo: { t: `Una auditoría de ${e(AUDITORIA_CANALES.precioOferta)}, repartida`, n: AUDITORIA_CANALES.precioOferta },
  porque: 'Es un trabajo concreto, con principio y final: se revisa el negocio, se entrega el informe y se explica. El local no queda atado a nada.',
  momentos: [
    { cuando: 'Al contratar', t: 'El informe completo', d: `Un solo pago, ahora a precio de oferta (${e(AUDITORIA_CANALES.precioOferta)} en lugar de ${e(AUDITORIA_CANALES.precioAncla)}).`, n: AUDITORIA_CANALES.precioOferta },
    { cuando: 'Después', t: 'Nada más', d: 'Si el informe le lleva a contratar la carta, la app o un evento, se paga según su tarifa.' },
    LIQUIDACION,
  ],
  tu: [
    ['Encontrar el local', 'Le enseñas un fallo real que se ve en Google en diez segundos.'],
    ['Cobrar el informe', 'Con tu enlace y en tu propia pasarela.'],
    ['Acompañar en la reunión', 'Repasáis los puntos con el dueño y apuntas qué le preocupa más.'],
    ['Proponer el siguiente paso', 'El producto que resuelve lo que ha salido en el informe.'],
  ],
  dkTitulo: 'DKitchen: el informe',
  dk: [
    ['Su presencia en Google', 'Datos, horarios, categorías, fotos y posición en su zona.'],
    ['Sus reseñas y sus redes', 'Qué responder, cómo hacerlo y qué mejorar.'],
    ['La rentabilidad de su carta', 'Con escandallo: qué platos le dejan dinero y cuáles no.'],
    ['Un plan ordenado', 'Las mejoras por orden de impacto, para empezar por lo que más le afecta.'],
  ],
  notas: [
    ['¿Para qué sirve si cuesta tan poco?', 'Para abrir la puerta. Un dueño que ve dónde pierde clientes entiende por qué necesita lo demás.'],
    ['¿Le obliga a comprar algo?', 'No. El informe es suyo y puede aplicarlo por su cuenta.'],
    ['¿Se puede repetir?', 'Sí. Cada informe se paga aparte.'],
  ],
};
