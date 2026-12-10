import { LICENCIA } from '@/lib/pricing-config';

/**
 * Guías de Mi Agencia (09/12/2026 · Alex: «formación real, que explique cómo conectar Stripe, cómo dar altas y que los
 * contratos salen solos con sus datos»). Son el manual de uso, paso a paso; las lecciones enseñan a vender.
 * `video`: enlace a la clase de Skool cuando esté grabada (mientras, se indica que está en preparación).
 */
export type Guia = {
  id: string; titulo: string; cuando: string; minutos: number;
  pasos: string[]; ojo: string[]; donde: { texto: string; href: string }; video: string | null;
};

const r = LICENCIA.reparto;

export const GUIAS: Guia[] = [
  {
    id: 'G1', titulo: 'Conectar tu cobro', cuando: 'El primer día, antes de nada', minutos: 20, video: null,
    donde: { texto: 'Mi Agencia → Cobro', href: '/socio/cobro' },
    pasos: [
      'Entra en Mi Agencia → Cobro. Verás dos caminos: abrir tu cuenta de Stripe desde cero o conectar la que ya tengas.',
      'Si no tienes Stripe, pulsa «Crear mi cuenta de Stripe». Stripe te pide tus datos, tu DNI y tu cuenta bancaria. Es su proceso y tarda unos 20 minutos.',
      'Si ya tienes cuenta de Stripe, pulsa «Ya tengo cuenta de Stripe: conectarla», entra con tu usuario y autoriza. Nunca pegas claves en ningún sitio.',
      'Al volver, Mi Agencia comprueba con Stripe que la cuenta está «Activa». Si Stripe aún revisa algo, te lo dice ahí mismo y te deja seguir más tarde.',
      'Mira el cuadro «Así te ve tu cliente al pagar»: nombre, extracto del banco y web. Si conectaste una cuenta que ya tenías y sale otro negocio, cámbialo en Stripe antes de seguir.',
      'Haz la prueba de cobro de 1 €: pagas con tu tarjeta en la misma página que verán tus clientes. Entra en tu Stripe con tu factura y Mi Agencia lo marca. No cuenta para la tarifa de uso.',
      'Domicilia una tarjeta para la tarifa de uso: es la que DKitchen carga cada mes por la parte que le corresponde de lo que cobres.',
    ],
    ojo: [
      'El dinero de tus clientes entra en TU cuenta de Stripe. DKitchen no lo toca nunca.',
      'Tú cobras tu servicio al restaurante; lo que el restaurante vende a sus clientes lo cobra él, en su propia pasarela. Nunca cobres en nombre de un restaurante.',
      'Si Stripe te pide más documentos, el alta queda a medias hasta que los envíes. Mira el correo de Stripe, no el nuestro.',
      'Otra pasarela (SumUp, Revolut…) se pide desde la misma pantalla y la aprueba DKitchen. Stripe es la única que se conecta sola.',
    ],
  },
  {
    id: 'G2', titulo: 'Tus datos fiscales y los contratos automáticos', cuando: 'Antes de tu primera alta', minutos: 4, video: null,
    donde: { texto: 'Mi Agencia → Cobro → Tus datos fiscales', href: '/socio/cobro#fiscal' },
    pasos: [
      'Cuando un cliente paga un alta tuya, la Plataforma genera su contrato en ese mismo momento. No lo redactas tú y no hay que firmar papeles.',
      'En ese contrato el proveedor eres tú: vendes en tu nombre, cobras y facturas. Por eso salen tu nombre o razón social, tu NIF y tu domicilio fiscal.',
      'Rellénalos en Mi Agencia → Cobro → «Tus datos fiscales», tal y como figuran en Hacienda. Se comprueba que el NIF, NIE o CIF es válido.',
      'Sin estos datos no se abre ninguna alta: es uno de los cuatro pasos de tu puesta en marcha.',
      'El cliente ve su contrato y su factura en «Mis documentos» de su Admin. La factura sale de tu Stripe, con tus datos.',
    ],
    ojo: [
      'Si cambias de autónomo a sociedad, actualiza los datos antes de la siguiente alta: los contratos nuevos salen con los datos nuevos.',
      'Tus obligaciones fiscales (IVA, IRPF, modelo de alta) son tuyas. Consúltalas con tu gestoría.',
      'DKitchen sigue siendo la dueña de la Plataforma y la encargada del tratamiento de datos: eso también figura en el contrato.',
    ],
  },
  {
    id: 'G3', titulo: 'Dar de alta un local, paso a paso', cuando: 'Cuando el dueño dice «venga»', minutos: 6, video: null,
    donde: { texto: 'Mi Agencia → Mis clientes → Dar de alta a un local', href: '/socio' },
    pasos: [
      'En Mis clientes, elige el producto: Carta QR, App Signature o Experience. Cada uno tiene «Abrir el alta» y «Enviar por WhatsApp».',
      'Delante del dueño: pulsa «Abrir el alta» y que pague en su móvil o en el tuyo. Si no está delante, mándale el enlace por WhatsApp.',
      'El enlace ya lleva tu código. No hace falta que el dueño escriba nada para que el alta quede a tu nombre.',
      'El dueño elige plan y paga. En ese momento se crea su cuenta, le llega el correo para poner su contraseña y se genera su contrato con tus datos.',
      'En Mis clientes ves el alta al momento. Desde ahí atiendes sus tickets y ves lo que ha pagado.',
      'Antes de irte: ayúdale a entrar en su Admin, subir el logo y tres o cuatro platos. Un cliente que sale con la carta montada no se da de baja.',
    ],
    ojo: [
      'Nunca cobres en mano ni por Bizum: todo pago va por el enlace oficial. Si no, no hay contrato, ni atribución, ni comisión.',
      'Nunca prometas ventas ni resultados. Enseña lo que hace el producto con su propia carta.',
      'Precios distintos a los oficiales no existen. Si un caso lo pide, envíalo a DKitchen desde Soporte antes de decir que sí.',
    ],
  },
  {
    id: 'G4', titulo: 'Tu día en Mi Agencia', cuando: 'Cada mañana, 5 minutos', minutos: 5, video: null,
    donde: { texto: 'Mi Agencia → Hoy', href: '/socio/hoy' },
    pasos: [
      'Abre Hoy. Arriba ves tu semana frente a tu objetivo: visitas y contactos.',
      'Debajo, por orden de lo que más vende: propuestas que acaban de abrir (llama hoy), seguimientos que tocan, tu ruta, tus tareas y los tickets de tus clientes.',
      'Cada visita o contacto se anota en la ficha del negocio, en Prospección. Es lo que suma a tu semana y lo que te protege si ese negocio contrata más tarde.',
      'Lo que no sea una visita (llevar una demo, preparar una reunión) va a Tareas. Lo que no hagas hoy, pásalo a mañana con un toque.',
      'El lunes, abre Plan: revisa tu objetivo y reparte la semana. Es mejor poco cada día que mucho un solo día.',
      'Cierra el día con el Entrenador diario: 5 minutos de objeciones y precios para no perder agilidad.',
    ],
    ojo: [
      `Tu trabajo queda protegido ${LICENCIA.proteccionDias} días: si un negocio al que enviaste propuesta o demo desde Mi Agencia contrata directamente con DKitchen, cuenta como tuyo. Solo vale lo registrado en Mi Agencia.`,
      'Los datos de tus prospectos y clientes se quedan en Mi Agencia. No los copies a hojas de cálculo ni a tu agenda personal (RGPD).',
    ],
  },
  {
    id: 'G5', titulo: 'Tickets de tus clientes y soporte', cuando: 'Cuando un cliente o tú tenéis una duda', minutos: 4, video: null,
    donde: { texto: 'Mi Agencia → Soporte', href: '/socio/soporte' },
    pasos: [
      'Tus clientes tienen su ayuda dentro de su Admin. Si no se resuelve, abren un ticket y te llega a Mis clientes → Tickets.',
      'Responde desde ahí: el cliente lo recibe en su Admin y por correo. Si el ticket queda resuelto, ciérralo.',
      'Tus propias dudas: pregunta al asistente en Soporte. Responde con lo que enseña la Academia, tu licencia y el estado de tu cuenta.',
      'Lo que solo decide DKitchen (otra pasarela, devoluciones, bajas, disputas, precios especiales, un fallo técnico): pulsa «Enviar a DKitchen». La respuesta te llega al Buzón.',
    ],
    ojo: [
      'Un ticket sin responder es un cliente que se enfría. Míralos cada día en Hoy.',
      'Si un cliente abre una disputa con su banco, avisa a DKitchen ese mismo día.',
    ],
  },
  {
    id: 'G6', titulo: 'Tu liquidación mensual', cuando: 'A primeros de cada mes', minutos: 4, video: null,
    donde: { texto: 'Mi Agencia → Cobro → Tu tarifa de uso', href: '/socio/cobro' },
    pasos: [
      'Todo lo que cobras a tus clientes entra en tu Stripe. Cada mes, la Plataforma calcula lo cobrado por cada producto.',
      `De lo cobrado (sin IVA) te quedas: con licencia vitalicia, el ${r.vitalicia.signatureQr} % en Carta QR y Signature, el ${r.vitalicia.marcas} % en marcas y el ${r.vitalicia.experienceAuditoria} % en Experience y Auditoría; con la Pro, el ${r.pro.signatureQr} %, el ${r.pro.marcas} % y el ${r.pro.experienceAuditoria} %.`,
      'El resto es la tarifa de uso de la Plataforma. DKitchen te la factura entre el día 1 y el 5 del mes siguiente y se carga en tu tarjeta domiciliada.',
      'En Cobro ves el detalle en todo momento: lo cobrado este mes, lo que te quedas y lo que se facturará.',
    ],
    ojo: [
      'La prueba de 1 € no cuenta. Solo cuentan los cobros creados por la Plataforma.',
      'Si el cargo de la tarjeta falla, te avisamos por correo y en Mi Agencia. Sin pagar la tarifa, el acceso puede suspenderse según tu contrato.',
    ],
  },
];

/**
 * Consejos y novedades: lo que se aprende en la calle y los cambios de la Plataforma. Lo más reciente primero.
 * Para añadir uno: una entrada nueva arriba (fecha AAAA-MM-DD). Se ven en la Academia de todos.
 */
export type Novedad = { fecha: string; tipo: 'consejo' | 'objecion' | 'novedad' | 'enfoque'; titulo: string; texto: string };
export const NOVEDADES: Novedad[] = [
  { fecha: '2026-12-09', tipo: 'novedad', titulo: 'Mi Agencia estrena Hoy, Tareas, Plan y Soporte',
    texto: 'Tu orden del día se monta solo con tus seguimientos, tu ruta, las propuestas que acaban de abrir y los tickets de tus clientes. Fija tu objetivo semanal en Plan y pregunta tus dudas al asistente en Soporte.' },
  { fecha: '2026-12-09', tipo: 'consejo', titulo: 'La primera visita no es para vender',
    texto: 'Es para que el dueño vea su propia carta en tu móvil. Lleva la demo hecha con su logo y dos o tres platos suyos. Si la ve, pregunta él. Si le hablas de planes antes de que la vea, desconecta.' },
  { fecha: '2026-12-09', tipo: 'objecion', titulo: '«Ya tengo la carta en PDF»',
    texto: 'No lo discutas: el PDF funciona. Pregunta cuándo fue la última vez que cambió un precio y cuánto tardó en actualizarlo. Enseña cómo se cambia un precio en su Admin en diez segundos, delante de él.' },
  { fecha: '2026-12-09', tipo: 'enfoque', titulo: 'A qué hora entrar',
    texto: 'Entre las 16:00 y las 19:00, o por la mañana antes de las 12:00 en cafeterías. Nunca en pleno servicio: si hay gente esperando, saluda, deja la tarjeta y vuelve otro día.' },
  { fecha: '2026-12-09', tipo: 'objecion', titulo: '«No tengo tiempo para esto»',
    texto: 'Precisamente por eso: tú se la dejas montada hoy. Ofrece hacerlo en el momento con su carta y su logo. Si aun así no, apunta en la ficha cuándo volver y pon el seguimiento.' },
  { fecha: '2026-12-09', tipo: 'consejo', titulo: 'Anota todo en la ficha, aunque sea un «no»',
    texto: 'Un «no» con motivo te dice cuándo volver y te enseña qué objeción te frena más. Y una propuesta enviada desde Mi Agencia te protege durante meses si el negocio contrata más tarde.' },
];
