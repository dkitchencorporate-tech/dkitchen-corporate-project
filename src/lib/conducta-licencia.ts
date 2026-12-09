/**
 * Código de conducta del Licenciado (anexo del contrato de licencia, cláusula 18.4 · 10/12/2026, Alex con su abogado).
 * Se acepta al final de la puesta en marcha (dk.licencia_conducta_aceptar) y está siempre visible en Mi Agencia →
 * Compromisos. Si cambia el texto, sube la versión (CC-x.y): la base guarda la versión aceptada por cada licenciado.
 */
export const CONDUCTA_VERSION = 'CC-1.0';
export const CONDUCTA_FECHA = '10/12/2026';

export type Compromiso = { n: number; titulo: string; texto: string; gravedad: 'grave' | 'muy grave' };

export const COMPROMISOS: Compromiso[] = [
  { n: 1, gravedad: 'muy grave', titulo: 'Mantener tu cobro conectado a la Plataforma',
    texto: 'Mientras tengas clientes activos, tu cuenta de Stripe sigue conectada a la Plataforma. Si quieres dejarlo, avísanos por escrito con 30 días y haz el traspaso de tus clientes (contrato, cláusulas 6.5 y 6.6). Desconectarla o cerrarla sin ese aviso suspende tu licencia en el momento en que la Plataforma lo detecta.' },
  { n: 2, gravedad: 'muy grave', titulo: 'Cobrar siempre por la Plataforma',
    texto: 'Los productos de DKitchen se cobran solo con los enlaces de Mi Agencia. Nunca en efectivo, por Bizum, con facturas hechas a mano ni con una pasarela no aprobada por DKitchen (contrato, cláusulas 6.4 y 11.2).' },
  { n: 3, gravedad: 'grave', titulo: 'Respetar los precios oficiales',
    texto: 'No cambias precios ni inventas descuentos o regalos. Las únicas promociones son las que DKitchen publica para todos. Si un caso lo necesita, lo pides desde Soporte antes de ofrecerlo.' },
  { n: 4, gravedad: 'grave', titulo: 'Decir solo la verdad',
    texto: 'No prometes ingresos, ventas, resultados ni funciones que el producto no tiene. Enseñas lo que hace con la carta y la marca del propio negocio.' },
  { n: 5, gravedad: 'grave', titulo: 'Presentarte como lo que eres',
    texto: 'Eres un licenciado independiente de Agencia DKitchen. No te haces pasar por DKitchen, por su equipo ni por otra persona, y usas la marca solo con los materiales que te damos (contrato, cláusula 11.3).' },
  { n: 6, gravedad: 'muy grave', titulo: 'Proteger el software y los materiales',
    texto: 'No copias, revendes, cedes ni enseñas por dentro la Plataforma, la Academia, los guiones ni las plantillas, ni creas con ellos productos propios o de terceros (contrato, cláusula 11.2).' },
  { n: 7, gravedad: 'muy grave', titulo: 'Cuidar los datos de los clientes',
    texto: 'Los datos de tus prospectos y clientes se quedan en Mi Agencia. No los copias a hojas de cálculo, agendas ni otras herramientas, y no los usas para nada ajeno a la licencia (contrato, cláusula 17; RGPD).' },
  { n: 8, gravedad: 'muy grave', titulo: 'No llevarte clientes a la competencia',
    texto: 'Mientras tengas la licencia y durante los 12 meses siguientes a su fin, no ofreces a tus clientes productos que compitan con los de DKitchen ni les animas a dejar la Plataforma (contrato, cláusula 11.6).' },
  { n: 9, gravedad: 'grave', titulo: 'Atender a tus clientes',
    texto: 'Respondes los tickets de tus clientes y no ocultas devoluciones, reclamaciones ni disputas: si un cliente abre una disputa con su banco, avisas a DKitchen ese mismo día.' },
  { n: 10, gravedad: 'grave', titulo: 'Prospectar dentro de la ley',
    texto: 'Nada de spam, mensajes masivos sin permiso ni llamadas a quien no quiere publicidad. Sigues lo que enseña la Academia sobre la LSSI y la protección de datos.' },
  { n: 11, gravedad: 'grave', titulo: 'Tu acceso es solo tuyo',
    texto: 'No prestas tu acceso a Mi Agencia ni tu código a nadie. Si alguien trabaja contigo, lo pides a DKitchen para que tenga su propio acceso.' },
  { n: 12, gravedad: 'muy grave', titulo: 'Cero fraude',
    texto: 'No cobras un servicio que no vas a dar, no suplantas a nadie y no usas la Plataforma para engañar a un cliente, a Stripe o a DKitchen.' },
];

export const CONSECUENCIAS: { nivel: string; texto: string }[] = [
  { nivel: 'Aviso', texto: 'Para un incumplimiento grave puntual: te escribimos, queda registrado y tienes 15 días para corregirlo (contrato, cláusula 18.2).' },
  { nivel: 'Suspensión', texto: 'Para un incumplimiento muy grave, uno grave que se repite o uno que no se corrige: tu licencia queda suspendida y no puedes dar altas. Tus clientes no se cortan nunca: DKitchen sigue dándoles el servicio.' },
  { nivel: 'Fin del contrato', texto: 'Si no se resuelve, DKitchen termina el contrato y pasa a prestar el servicio a tus clientes directamente (cláusulas 6.6 y 12.3).' },
  { nivel: 'Daños y acciones legales', texto: 'Respondes de los daños y perjuicios que cause el incumplimiento, incluida la tarifa de uso y los cobros que DKitchen deje de percibir, y DKitchen puede ejercer las acciones legales que correspondan.' },
];

/** Lo que la Plataforma vigila, dicho al licenciado con claridad (contrato, cláusula 6.7). */
export const VIGILANCIA = [
  'Que tu cuenta de Stripe siga conectada y pueda cobrar.',
  'Los cobros que crea la Plataforma en tu cuenta: pagados, fallidos, devueltos, en disputa o cancelados.',
  'Los cobros de productos DKitchen que no salgan de la Plataforma.',
  'Nunca el resto de tu actividad en Stripe: si usas tu cuenta para otro negocio, eso no se lee ni se guarda.',
];
