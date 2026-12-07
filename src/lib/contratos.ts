import { BASE_OPERATIVA, FUNDADOR, QR_MENU, EXPERIENCE, LICENCIA } from '@/lib/pricing-config';
import { titular, CORREO_TITULAR } from '@/lib/titular';

/**
 * Contratos de DKitchen (01/11/2026, tareas 3fc6a2df y 27835609). Cuerpo FIJO y VERSIONADO
 * + Anexo A con los datos variables (formato aprobado el 05/10: A4, «Confidencial», cláusulas
 * numeradas, Anexo A en tabla, firmas). Los importes salen SIEMPRE de pricing-config.
 * Lo que va entre [[dobles corchetes]] es un hueco: lo decide Alex o llega de la base al
 * generar el contrato de un cliente concreto. Mientras haya huecos, el contrato es BORRADOR.
 */
export type Clausula = { n: string; titulo: string; texto: string[] };
export type Contrato = {
  id: 'comercial' | 'signature' | 'encargado' | 'qr' | 'experience' | 'particulares' | 'licencia';
  tipo: string;
  titulo: string;
  version: string;
  fecha: string;
  estado: 'borrador' | 'vigente';
  resumen: string;
  partes: [string, string];
  clausulas: Clausula[];
  anexo: { campo: string; valor: string }[];
  firmas: [string, string];
};

const eur = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
const M = BASE_OPERATIVA.mantenimiento;
const [T1, T2, T3] = M.tramos;
const L = QR_MENU.planes.ampliado;

/** Titular: Elisabet (autónoma) hasta que exista la empresa de Alex. Sus datos llegan con la tarea 279b7668. */
const T = titular();
const TITULAR = `${T ? T.nombre : '[[Elisabet · nombre completo]]'}, con NIF ${T ? T.nif : '[[NIF del titular]]'} ${T ? (T.domicilio ? `y domicilio fiscal en ${T.domicilio}` : `(domicilio fiscal a petición en ${CORREO_TITULAR})`) : 'y domicilio fiscal en [[dirección fiscal]]'}, que actúa con el nombre comercial DKitchen (dkitchencorporate.es) y el correo ${CORREO_TITULAR} (en adelante, «DKitchen»)`;

export const CONTRATOS: Contrato[] = [
  {
    id: 'comercial',
    tipo: 'Contrato de agencia comercial',
    titulo: 'Contrato de agente comercial independiente',
    version: 'v0.3',
    fecha: '02/11/2026',
    estado: 'vigente',
    resumen: 'Para los comerciales externos de Alex. Promueven y presentan clientes, pero no cierran altas ni cobran: el alta y el pago siempre pasan por Central y Stripe. Comisión: 20 % de lo cobrado durante los 12 primeros meses de cada cliente (Alex, 02/11). Se firma con una casilla al entrar en Academia.',
    partes: [
      TITULAR,
      'D./Dña. [[nombre del agente]], con NIF [[NIF]] y domicilio en [[dirección]], dado de alta como trabajador autónomo en el epígrafe que corresponde a su actividad (en adelante, «el Agente»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'El Agente se compromete, de forma continuada y a cambio de comisión, a promover los servicios de DKitchen (Carta QR, Fundador, Signature, Experience, Auditoría y extras del catálogo) entre negocios de hostelería y a presentar a DKitchen a los interesados.',
        'El contrato se rige por la Ley 12/1992, de 27 de mayo, sobre Contrato de Agencia.',
      ] },
      { n: '2', titulo: 'Sin poder para contratar ni cobrar', texto: [
        'El Agente NO puede cerrar contratos en nombre de DKitchen, aceptar pedidos, firmar ni comprometer a DKitchen frente a terceros. Toda alta la confirma DKitchen desde su sistema (Central) y se paga solo por la pasarela de DKitchen (Stripe).',
        'El Agente nunca recibe dinero de los clientes, ni en efectivo ni por transferencia, bizum u otro medio. Si un cliente intentara pagarle, debe remitirle al enlace de pago oficial.',
      ] },
      { n: '3', titulo: 'Independencia', texto: [
        'El Agente es un profesional independiente: organiza su tiempo, su ruta y sus medios (vehículo, teléfono, desplazamientos) y asume sus gastos, salvo pacto escrito. No existe relación laboral ni horario.',
        'El Agente está dado de alta como autónomo y al corriente de sus obligaciones fiscales y de Seguridad Social, y lo acreditará cuando DKitchen lo pida.',
      ] },
      { n: '4', titulo: 'Zona y exclusividad', texto: [
        'Zona: [[zona]]. El contrato NO es exclusivo para ninguna de las partes: DKitchen puede vender directamente o con otros agentes en la misma zona, y el Agente puede trabajar para otras empresas siempre que no comercialice software competidor para hostelería mientras dure el contrato.',
      ] },
      { n: '5', titulo: 'Forma de trabajar', texto: [
        'El Agente usa solo los precios, ofertas y materiales vigentes publicados por DKitchen (Central → Ofertas y Academia). No puede prometer descuentos, plazos o funciones que no figuren en ellos.',
        'Registra cada visita y cada contacto en la herramienta de prospección de DKitchen el mismo día, con su resultado, y comunica cualquier información relevante del mercado o de la competencia.',
        'Supera la formación básica de la Academia antes de visitar en nombre de DKitchen y se presenta siempre como agente independiente de DKitchen.',
      ] },
      { n: '6', titulo: 'Comisión', texto: [
        'El Agente cobra la comisión fijada en el Anexo A sobre los importes efectivamente cobrados por DKitchen (sin IVA) a los clientes que el Agente haya presentado y que consten asignados a su cartera en Central.',
        'Se comisionan: el primer pago del cliente y sus cuotas recurrentes de los 12 meses siguientes al alta (con el % de cuotas del Anexo A). No generan comisión los impuestos, los reembolsos, los cargos devueltos ni las campañas de publicidad que paga el propio cliente.',
        'Si un cobro comisionado se devuelve o se reembolsa, su comisión se descuenta de la siguiente liquidación.',
      ] },
      { n: '7', titulo: 'Liquidación y pago', texto: [
        'DKitchen pone a disposición del Agente, en Central → Comerciales, el detalle de sus clientes, cobros y comisiones. La liquidación es mensual: el Agente emite su factura con el IVA y la retención de IRPF que correspondan, y DKitchen la paga por transferencia en los 15 días siguientes.',
        'El Agente puede pedir comprobar los datos de cobro de sus clientes en los términos del artículo 15 de la Ley 12/1992.',
      ] },
      { n: '8', titulo: 'Datos personales', texto: [
        'Los datos de los prospectos y clientes son de DKitchen, que es responsable del tratamiento. El Agente los trata solo como encargado (artículo 28 del RGPD): para la finalidad del contrato, dentro de la herramienta de DKitchen, sin copiarlos ni usarlos para otros fines, con confidencialidad y devolviéndolos o borrándolos al terminar.',
        'Solo envía comunicaciones comerciales por correo o mensajería con consentimiento previo del destinatario o relación anterior, tal como lo registra la herramienta (LSSI, artículo 21).',
      ] },
      { n: '9', titulo: 'Confidencialidad y propiedad', texto: [
        'El Agente guarda secreto sobre precios internos, márgenes, clientes, métodos y cualquier información no pública de DKitchen, durante el contrato y 3 años después.',
        'La marca DKitchen, los materiales comerciales, la Academia y el software son de DKitchen. El Agente solo los usa para este contrato y los devuelve o destruye al terminar.',
      ] },
      { n: '10', titulo: 'Duración y fin', texto: [
        'El contrato es indefinido. Cualquiera de las partes puede terminarlo por escrito con el preaviso del artículo 25 de la Ley 12/1992 (un mes por cada año de vigencia, con un máximo de seis). Se puede terminar sin preaviso por incumplimiento grave, en especial si el Agente cobra a clientes, promete condiciones no autorizadas o hace mal uso de los datos.',
        'Las comisiones de cobros hechos antes del fin se pagan con normalidad. La indemnización por clientela, cuando proceda, se rige por el artículo 28 de la Ley 12/1992.',
      ] },
      { n: '11', titulo: 'Ley y tribunales', texto: [
        'Se aplica la ley española. Para cualquier controversia son competentes los juzgados del domicilio del Agente, tal como establece la Ley 12/1992.',
      ] },
      { n: '12', titulo: 'Firma', texto: [
        'El Agente firma de forma electrónica marcando la casilla «He leído el contrato y lo acepto» en la Academia de DKitchen, con su cuenta personal y su segundo factor. DKitchen guarda la versión firmada con la fecha, la hora, la IP, el navegador y la huella del texto, y envía al Agente una copia en PDF. DKitchen acepta el contrato con el alta del Agente en Central.',
      ] },
    ],
    anexo: [
      { campo: 'Agente', valor: '[[nombre del agente]] · NIF [[NIF]] · [[dirección]]' },
      { campo: 'Zona', valor: '[[zona]]' },
      { campo: 'Comisión sobre el primer pago', valor: '20 % de lo cobrado (sin IVA)' },
      { campo: 'Comisión sobre las cuotas de los 12 primeros meses', valor: '20 % de lo cobrado (sin IVA)' },
      { campo: 'Fecha de inicio', valor: '[[fecha de firma]]' },
      { campo: 'Formación Academia', valor: 'Se registra en Central → Comerciales al aprobarla; hasta entonces el Agente no visita en nombre de DKitchen' },
      { campo: 'Versión del texto', valor: 'v0.3 · 02/11/2026' },
    ],
    firmas: ['Por DKitchen', 'El Agente'],
  },
  {
    id: 'signature',
    tipo: 'Contrato de servicio',
    titulo: 'Contrato DKitchen Signature',
    version: 'v0.3',
    fecha: '07/12/2026',
    estado: 'borrador',
    resumen: `App propia con la marca del local sobre el motor de DKitchen. Entrada ${eur(BASE_OPERATIVA.pagoUnico)} + IVA, ${M.mesesGratis} meses gratis y cuota por tramos desde ${eur(T1.cuota)}/mes. La app es del cliente; el motor sigue siendo de DKitchen.`,
    partes: [
      TITULAR,
      '[[razón social o nombre del titular del local]], con NIF/CIF [[NIF]] y domicilio en [[dirección]], titular del local [[nombre comercial]] (en adelante, «el Cliente»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen crea y mantiene para el Cliente una aplicación de pedidos con su marca («la App»): carta, pedidos y pago en línea, pantalla de cocina, comandero (versión Pro incluida), fidelización y panel de gestión, publicada en el dominio o subdominio del Anexo A.',
        'La App funciona sobre el software común de DKitchen («el Motor»), que DKitchen desarrolla y actualiza para todos sus clientes.',
      ] },
      { n: '2', titulo: 'Puesta en marcha y entrega', texto: [
        `La entrada (${eur(BASE_OPERATIVA.pagoUnico)} + IVA, o ${BASE_OPERATIVA.fraccionado.cuotas} pagos de ${eur(BASE_OPERATIVA.fraccionado.importeCuota)} + IVA con ${BASE_OPERATIVA.fraccionado.diasEntreCuotas} días entre ellos) incluye la puesta en marcha y el pack de arranque (valor declarado ${eur(BASE_OPERATIVA.packArranque.valorDeclarado)}).`,
        'DKitchen entrega la App en 15 días hábiles desde que el Cliente aporta su marca, su carta y sus fotos. Al entregarla firma con el Cliente un acta de entrega. Si en 10 días hábiles el Cliente no comunica fallos concretos, la App se entiende aceptada.',
      ] },
      { n: '3', titulo: 'Cuota de mantenimiento por tramos', texto: [
        `Los ${M.mesesGratis} primeros meses son gratis. Desde el mes ${M.empiezaEnMes}, el Cliente paga una cuota mensual según su volumen, medido por ventas cobradas por la App (sin IVA) o por pedidos al mes, lo que se alcance antes:`,
        `${T1.nombre}: hasta ${eur(T1.hastaVentas)} o ${T1.hastaPedidos} pedidos → ${eur(T1.cuota)}/mes (${T1.usuarios} usuarios, ${T1.productos} productos) · ${T2.nombre}: hasta ${eur(T2.hastaVentas)} o ${T2.hastaPedidos.toLocaleString('es-ES')} pedidos → ${eur(T2.cuota)}/mes (${T2.usuarios} usuarios, ${T2.productos} productos) · ${T3.nombre}: hasta ${eur(T3.hastaVentas)} o ${T3.hastaPedidos.toLocaleString('es-ES')} pedidos → ${eur(T3.cuota)}/mes (${T3.usuarios} usuarios, ${T3.productos.toLocaleString('es-ES')} productos) · A medida: más de ${eur(T3.hastaVentas)}, más de ${T3.hastaPedidos.toLocaleString('es-ES')} pedidos o 2 o más locales → desde ${eur(M.aMedida.desde)} + ${eur(M.aMedida.porLocalAdicional)} por local adicional. Todos los importes, más IVA.`,
        'Medición: con los datos del propio sistema, visibles para el Cliente en su panel en tiempo real.',
        'Subida: solo si supera su tramo 2 meses naturales seguidos; DKitchen avisa por escrito y la nueva cuota se aplica 30 días después, como máximo un tramo por trimestre. Bajada: si queda por debajo 3 meses naturales seguidos, baja de tramo sola desde el siguiente cobro.',
        'A medida: al cumplir cualquiera de sus condiciones, DKitchen propone condiciones particulares con 60 días de aviso. Si el Cliente no las acepta, puede terminar el contrato con la entrega del código desplegado de su App (cláusula 7) y la exportación completa de sus datos.',
        'Los límites de usuarios y productos no cortan el servicio: superarlos solo abre la revisión de tramo.',
      ] },
      { n: '4', titulo: 'Sin comisión e IPC', texto: [
        'DKitchen no cobra comisión por pedido ni porcentaje sobre las ventas del Cliente, nunca.',
        'La cuota se actualiza una vez al año, en la fecha de aniversario, según la variación del IPC general publicada por el INE.',
      ] },
      { n: '5', titulo: 'Pagos e impago', texto: [
        'Los pagos se cargan por Stripe a la tarjeta o cuenta del Cliente al inicio de cada mes de servicio. DKitchen emite factura de cada cobro.',
        'Si un cobro falla, DKitchen avisa y reintenta. Pasados 15 días sin pago, puede suspender el panel de gestión hasta que se regularice; la App sigue mostrando la carta a los comensales durante otros 15 días. Con 60 días de impago, DKitchen puede resolver el contrato.',
      ] },
      { n: '6', titulo: 'Propiedad de la App', texto: [
        'Son del Cliente desde el pago de la entrada: su marca, su dominio, su diseño, sus textos, fotos y carta, y la capa de la App hecha para él (pantallas y personalizaciones). DKitchen le cede por escrito los derechos de explotación de esa capa.',
        'DKitchen entrega al Cliente el repositorio de su App y la copia de su base de datos cuando termine el contrato o, si lo pide, al cumplir el primer año.',
      ] },
      { n: '7', titulo: 'Licencia del Motor', texto: [
        'El Motor (lógica de pedidos, pagos, cocina, comandero, fidelización, funciones de la base de datos y conexiones fiscales) es de DKitchen. Mientras el contrato esté vigente, el Cliente tiene una licencia de uso no exclusiva e intransferible, solo para sus locales.',
        'El Cliente no puede copiar, revender, sublicenciar ni aplicar ingeniería inversa al Motor, ni usarlo para terceros.',
        'Al terminar el contrato, el Cliente recibe únicamente el código desplegado de su propia App (la capa cliente: sus pantallas, la configuración de su marca y sus recursos) y la copia de sus datos, para alojarla por su cuenta o migrarla a otro sistema. Desde ese momento, el alojamiento, las actualizaciones y el soporte corren de su cuenta.',
        'El Motor central multicliente, sus funciones de base de datos, Central y sus actualizaciones no se ceden, venden ni licencian de forma perpetua en ningún caso: su propiedad intelectual sigue siendo de DKitchen.',
      ] },
      { n: '8', titulo: 'Datos de los comensales', texto: [
        'El Cliente es el responsable de los datos de sus comensales; DKitchen los trata como encargado (artículo 28 del RGPD) según el contrato de encargado del tratamiento que se firma junto a este. Los datos se alojan en la Unión Europea y el Cliente puede exportarlos siempre.',
      ] },
      { n: '9', titulo: 'Cobros de los pedidos', texto: [
        'Los pagos de los comensales van directamente a la pasarela del Cliente (su propia cuenta de Stripe u otra compatible). DKitchen nunca recibe ni retiene el dinero de los pedidos.',
      ] },
      { n: '10', titulo: 'Obligaciones fiscales del local (VeriFactu)', texto: [
        'La emisión de facturas o tiques a los comensales y el cumplimiento de VeriFactu corresponden al Cliente, a través de su TPV o del proveedor homologado que elija. La App puede conectarse a ese sistema; DKitchen no emite facturas en nombre del Cliente.',
      ] },
      { n: '11', titulo: 'Servicio y soporte', texto: [
        'DKitchen mantiene la App en funcionamiento, aplica las actualizaciones del Motor y da soporte desde el panel y por correo. Objetivo de disponibilidad: 99,5 % mensual. Respuesta a incidencias que impidan vender: 4 horas laborables; resto: 2 días laborables.',
      ] },
      { n: '12', titulo: 'Responsabilidad', texto: [
        'DKitchen responde de prestar el servicio con diligencia profesional. Salvo dolo o culpa grave, su responsabilidad total se limita a lo pagado por el Cliente en los 12 meses anteriores al hecho. Ninguna parte responde del lucro cesante ni de fallos de terceros ajenos a su control (proveedores de internet, pasarelas o fuerza mayor).',
      ] },
      { n: '13', titulo: 'Confidencialidad', texto: [
        'Las partes guardan secreto sobre la información no pública que conozcan por este contrato (precios particulares, datos de negocio, código del Motor) durante el contrato y 3 años después.',
      ] },
      { n: '14', titulo: 'Duración y baja', texto: [
        'El contrato es indefinido y sin permanencia. El Cliente puede darse de baja con 30 días de aviso desde su panel o por correo. La entrada no se reembolsa una vez empezada la puesta en marcha. Al darse de baja se aplican las cláusulas 6 y 7.',
        'Al ser un contrato entre empresas, no aplica el derecho de desistimiento de los consumidores.',
      ] },
      { n: '15', titulo: 'Ley, tribunales y firma', texto: [
        'Se aplica la ley española. Para cualquier controversia, las partes se someten a los juzgados del domicilio de DKitchen. Las partes firman de forma electrónica; DKitchen guarda la aceptación con la fecha, la IP y la versión del texto.',
      ] },
    ],
    anexo: [
      { campo: 'Cliente (razón social, NIF, domicilio)', valor: '[[desde la ficha del cliente]]' },
      { campo: 'Local y nombre comercial', valor: '[[desde la ficha]]' },
      { campo: 'Dominio o subdominio de la App', valor: '[[slug]].dkitchencorporate.es o el dominio propio del Cliente' },
      { campo: 'Entrada', valor: `${eur(BASE_OPERATIVA.pagoUnico)} + IVA (pago único) o ${BASE_OPERATIVA.fraccionado.cuotas} × ${eur(BASE_OPERATIVA.fraccionado.importeCuota)} + IVA` },
      { campo: 'Fundador (si aplica)', valor: `Entrada ${eur(FUNDADOR.signature.entrada)} + IVA en pago único y ${eur(FUNDADOR.signature.mensual)}/mes durante ${FUNDADOR.signature.meses} meses; después, la cuota de su tramo` },
      { campo: 'Meses gratis', valor: `${M.mesesGratis} (la cuota empieza en el mes ${M.empiezaEnMes})` },
      { campo: 'Tramo inicial', valor: `${T1.nombre} · ${eur(T1.cuota)}/mes + IVA` },
      { campo: 'Plazo de entrega', valor: '15 días hábiles desde recibir marca, carta y fotos' },
      { campo: 'Fecha de pago y de firma', valor: '[[desde Stripe y el registro de aceptación]]' },
      { campo: 'Versión del texto', valor: 'v0.3 · 07/12/2026' },
    ],
    firmas: ['Por DKitchen', 'El Cliente'],
  },
  {
    id: 'encargado',
    tipo: 'Contrato de encargado del tratamiento (art. 28 RGPD)',
    titulo: 'Contrato de encargado del tratamiento',
    version: 'v0.1',
    fecha: '01/11/2026',
    estado: 'borrador',
    resumen: 'Lo firma cada local que contrata Carta QR, Signature o Experience: el local es responsable de los datos de sus comensales y DKitchen solo los trata por su cuenta, con las garantías del RGPD. Se acepta junto con el servicio.',
    partes: [
      'El local [[razón social o nombre del titular]], con NIF/CIF [[NIF]] y domicilio en [[dirección]] (en adelante, «el Responsable»)',
      TITULAR.replace('(en adelante, «DKitchen»)', '(en adelante, «el Encargado» o «DKitchen»)'),
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen trata, por cuenta del Responsable, los datos personales necesarios para prestar los servicios contratados (Carta QR, Signature y/o Experience), solo para esa finalidad y siguiendo las instrucciones documentadas del Responsable, que son este contrato y la configuración que el Responsable hace en su panel.',
      ] },
      { n: '2', titulo: 'Datos y personas afectadas', texto: [
        'Personas: comensales y clientes del local (reservas, pedidos, entradas, fidelización y mensajes) y personal del local con acceso al panel.',
        'Datos: identificativos y de contacto (nombre, teléfono, correo), detalle de reservas, pedidos y entradas, puntos de fidelización y las notas que escriba el propio comensal. DKitchen no trata datos de tarjetas: el cobro lo hace la pasarela del Responsable.',
        'Operaciones: recogida, registro, conservación, consulta, comunicación al Responsable y supresión.',
      ] },
      { n: '3', titulo: 'Duración', texto: [
        'Mientras el Responsable tenga contratado algún servicio. Al terminar, DKitchen pone los datos a disposición del Responsable durante 60 días para que los exporte y después los suprime, salvo que una ley obligue a conservarlos (en ese caso, bloqueados).',
      ] },
      { n: '4', titulo: 'Obligaciones de DKitchen', texto: [
        'Tratar los datos solo según las instrucciones del Responsable y avisarle si alguna instrucción le parece contraria a la ley.',
        'Garantizar que las personas autorizadas a tratar los datos se han comprometido a la confidencialidad.',
        'Aplicar medidas de seguridad adecuadas (artículo 32 del RGPD): cifrado en tránsito, acceso con contraseña y segundo factor para el personal interno, permisos en la base de datos por local, copias de seguridad y registro de accesos.',
        'Ayudar al Responsable a atender los derechos de los interesados (acceso, rectificación, supresión, oposición, limitación y portabilidad) y en las evaluaciones de impacto o consultas a la autoridad, cuando proceda.',
        'Notificar al Responsable cualquier violación de seguridad que afecte a sus datos sin dilación indebida y, en todo caso, en un máximo de 48 horas desde que la conozca, con la información disponible para que pueda notificarla a la autoridad si corresponde.',
        'Poner a disposición del Responsable la información necesaria para demostrar el cumplimiento y permitir auditorías razonables, avisadas con 30 días.',
      ] },
      { n: '5', titulo: 'Subencargados', texto: [
        'El Responsable autoriza a DKitchen a usar estos subencargados: Vercel Inc. (alojamiento), Neon (base de datos en Fráncfort, Alemania) y Arsys Internet S.L.U. (correo, España). Las transferencias fuera del Espacio Económico Europeo se amparan en el Marco de Privacidad de Datos UE-EE. UU. o en cláusulas contractuales tipo.',
        'DKitchen avisará con 30 días de antelación de cualquier cambio de subencargado; el Responsable puede oponerse y, si no hay acuerdo, terminar el servicio sin penalización. Cada subencargado queda obligado a las mismas garantías que este contrato.',
      ] },
      { n: '6', titulo: 'Obligaciones del Responsable', texto: [
        'Informar a sus comensales del tratamiento (su propio aviso de privacidad), contar con base legal para los datos que recoge y para las comunicaciones comerciales que envíe, y usar el servicio conforme a la ley.',
      ] },
      { n: '7', titulo: 'Responsabilidad', texto: [
        'Cada parte responde de sus propios incumplimientos del RGPD. Si DKitchen trata los datos para fines propios, pasa a ser considerado responsable de ese tratamiento.',
      ] },
      { n: '8', titulo: 'Ley y aceptación', texto: [
        'Se aplica el Reglamento (UE) 2016/679, la Ley Orgánica 3/2018 y la ley española. Este contrato forma parte de las condiciones del servicio y se acepta electrónicamente al contratar; DKitchen guarda la fecha, la IP y la versión aceptada.',
      ] },
    ],
    anexo: [
      { campo: 'Responsable (local, NIF, domicilio)', valor: '[[desde la ficha del cliente]]' },
      { campo: 'Servicios contratados', valor: '[[Carta QR / Signature / Experience, desde la ficha]]' },
      { campo: 'Subencargados vigentes', valor: 'Vercel · Neon (Fráncfort) · Arsys' },
      { campo: 'Contacto de privacidad de DKitchen', valor: 'dkitchen@dkitchencorporate.es' },
      { campo: 'Fecha de aceptación', valor: '[[desde el registro de aceptación al pagar]]' },
      { campo: 'Versión del texto', valor: 'v0.1 · 01/11/2026' },
    ],
    firmas: ['El Responsable (local)', 'Por DKitchen (Encargado)'],
  },
  {
    id: 'qr',
    tipo: 'Condiciones particulares',
    titulo: 'Contrato Carta QR',
    version: 'v0.1',
    fecha: '01/11/2026',
    estado: 'vigente',
    resumen: 'Para Carta, Local, Sala y Fundador. Recoge el plan, la cuota y las fechas de cada cliente y remite a las Condiciones del servicio (/terms), que se aceptan al pagar.',
    partes: [
      TITULAR,
      '[[razón social o nombre del titular del local]], con NIF/CIF [[NIF]] y domicilio en [[dirección]], titular del local [[nombre comercial]] (en adelante, «el Cliente»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen presta al Cliente el servicio de carta digital con código QR en el plan indicado en el Anexo A, con el panel de gestión y las funciones de ese plan.',
        'Este contrato completa las Condiciones del servicio publicadas en dkitchencorporate.es/terms, en la versión aceptada al pagar, que forman parte de él.',
      ] },
      { n: '2', titulo: 'Precio y cobro', texto: [
        `La cuota es la del Anexo A, más IVA, y se cobra por adelantado con la tarjeta del Cliente en cada periodo. En el plan ${L.nombre}, el primer mes cuesta ${eur(QR_MENU.primerMes)} + IVA con garantía de 30 días.`,
        'En la oferta Fundador (si aplica), el precio se mantiene mientras el Cliente siga activo en ese plan y sin impagos, cobrado por trimestre.',
      ] },
      { n: '3', titulo: 'Duración y baja', texto: [
        'Sin permanencia: el Cliente da de baja la renovación desde su panel cuando quiera y el servicio sigue hasta el final del periodo pagado. Los periodos pagados no se devuelven.',
      ] },
      { n: '4', titulo: 'Impago', texto: [
        'Si un cobro falla, DKitchen avisa y reintenta. Si el pago sigue sin entrar, el panel pasa a solo lectura y, a los 30 días del primer fallo, el servicio se suspende hasta que se regularice.',
      ] },
      { n: '5', titulo: 'Contenido y datos', texto: [
        'El contenido de la carta (platos, precios, alérgenos y disponibilidad) lo decide y mantiene el Cliente, que responde de que sea correcto. Los datos de sus comensales se tratan según el contrato de encargado del tratamiento, que se acepta junto a este.',
        'Tras la baja, DKitchen conserva la carta y los datos 60 días para que el Cliente pueda volver o pedir una copia; después los elimina.',
      ] },
      { n: '6', titulo: 'Ley y firma', texto: [
        'Se aplica la ley española. El Cliente acepta este contrato de forma electrónica al pagar; DKitchen guarda la fecha, la IP y la versión.',
      ] },
    ],
    anexo: [
      { campo: 'Cliente (razón social, NIF, domicilio)', valor: '[[desde la ficha del cliente]]' },
      { campo: 'Local', valor: '[[desde la ficha]]' },
      { campo: 'Lo contratado', valor: '[[concepto del cobro]]' },
      { campo: 'Importe pagado hoy', valor: '[[importe pagado]]' },
      { campo: 'Fecha de pago y aceptación', valor: '[[desde Stripe y el registro de aceptación]]' },
      { campo: 'Versión del texto', valor: 'v0.1 · 01/11/2026' },
    ],
    firmas: ['Por DKitchen', 'El Cliente'],
  },
  {
    id: 'experience',
    tipo: 'Contrato de servicio',
    titulo: 'Contrato DKitchen Experience',
    version: 'v0.1',
    fecha: '01/11/2026',
    estado: 'vigente',
    resumen: 'Para cada evento: DKitchen prepara el evento y su página de entradas por una tarifa fija; las entradas las cobra el local en su propia cuenta y DKitchen no cobra comisión.',
    partes: [
      TITULAR,
      '[[razón social o nombre del titular del local]], con NIF/CIF [[NIF]] y domicilio en [[dirección]], titular del local [[nombre comercial]] (en adelante, «el Cliente»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen prepara para el Cliente el evento indicado en el Anexo A: briefing, propuesta, página del evento para los comensales con venta de entradas, materiales de difusión y acompañamiento hasta el día del evento.',
      ] },
      { n: '2', titulo: 'Tarifa fija y sin comisión', texto: [
        `El Cliente paga la tarifa fija del Anexo A, más IVA (de ${eur(EXPERIENCE.tarifas.reusoFidelizado.precio)} a ${eur(EXPERIENCE.tarifas.primeraVez.precio)} según el caso). DKitchen no cobra comisión ni porcentaje sobre las entradas.`,
      ] },
      { n: '3', titulo: 'Entradas', texto: [
        'Las entradas se cobran directamente en la cuenta de pagos del Cliente (Stripe Connect). DKitchen nunca recibe ni retiene ese dinero. Las devoluciones de entradas, si las hay, las decide y hace el Cliente.',
      ] },
      { n: '4', titulo: 'Publicidad', texto: [
        'Si el Cliente quiere anuncios pagados del evento, el presupuesto de publicidad lo paga siempre el Cliente; DKitchen no adelanta capital.',
      ] },
      { n: '5', titulo: 'Plazos y cambios', texto: [
        'DKitchen entrega la propuesta tras recibir el briefing completo del Cliente. La tarifa cubre el trabajo de preparación: una vez empezado el briefing no se reembolsa, pero el Cliente puede cambiar la fecha del evento una vez sin coste.',
      ] },
      { n: '6', titulo: 'Datos y responsabilidad', texto: [
        'Los datos de los asistentes se tratan según el contrato de encargado del tratamiento, que se acepta junto a este. El Cliente organiza y responde del evento en su local (aforo, licencias, alérgenos y servicio).',
      ] },
      { n: '7', titulo: 'Ley y firma', texto: [
        'Se aplica la ley española. El Cliente acepta este contrato de forma electrónica al pagar; DKitchen guarda la fecha, la IP y la versión.',
      ] },
    ],
    anexo: [
      { campo: 'Cliente (razón social, NIF, domicilio)', valor: '[[desde la ficha del cliente]]' },
      { campo: 'Local', valor: '[[desde la ficha]]' },
      { campo: 'Evento y tarifa', valor: '[[concepto del cobro]]' },
      { campo: 'Importe pagado hoy', valor: '[[importe pagado]]' },
      { campo: 'Fecha de pago y aceptación', valor: '[[desde Stripe y el registro de aceptación]]' },
      { campo: 'Versión del texto', valor: 'v0.1 · 01/11/2026' },
    ],
    firmas: ['Por DKitchen', 'El Cliente'],
  },
  {
    id: 'particulares',
    tipo: 'Condiciones particulares',
    titulo: 'Condiciones particulares del servicio',
    version: 'v0.1',
    fecha: '01/11/2026',
    estado: 'vigente',
    resumen: 'Para los servicios sueltos (Auditoría, puesta a punto, Carta de Autor, idiomas, bono de imágenes, QR físicos y enlaces de cobro de Central): qué se ha comprado, por cuánto y en qué condiciones.',
    partes: [
      TITULAR,
      '[[razón social o nombre del titular del local]], con NIF/CIF [[NIF]] y domicilio en [[dirección]] (en adelante, «el Cliente»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen presta al Cliente el servicio indicado en el Anexo A, con el alcance descrito en su página de contratación o en la propuesta enviada desde DKitchen.',
        'Estas condiciones completan las Condiciones del servicio publicadas en dkitchencorporate.es/terms, en la versión aceptada al pagar.',
      ] },
      { n: '2', titulo: 'Precio', texto: [
        'El precio es el del Anexo A, más IVA, y se paga por adelantado. Si el servicio es periódico, se renueva al final de cada periodo hasta que el Cliente lo dé de baja desde su panel.',
      ] },
      { n: '3', titulo: 'Entrega', texto: [
        'DKitchen empieza el trabajo al recibir el pago y lo que necesite del Cliente (fotos, datos o accesos). Si DKitchen no puede prestar el servicio por causa propia, devuelve lo pagado. Una vez empezado el trabajo, el pago no se reembolsa.',
      ] },
      { n: '4', titulo: 'Ley y firma', texto: [
        'Se aplica la ley española. El Cliente acepta estas condiciones de forma electrónica al pagar; DKitchen guarda la fecha, la IP y la versión.',
      ] },
    ],
    anexo: [
      { campo: 'Cliente (razón social, NIF, domicilio)', valor: '[[desde la ficha del cliente]]' },
      { campo: 'Lo contratado', valor: '[[concepto del cobro]]' },
      { campo: 'Importe pagado hoy', valor: '[[importe pagado]]' },
      { campo: 'Fecha de pago y aceptación', valor: '[[desde Stripe y el registro de aceptación]]' },
      { campo: 'Versión del texto', valor: 'v0.1 · 01/11/2026' },
    ],
    firmas: ['Por DKitchen', 'El Cliente'],
  },
  {
    id: 'licencia',
    tipo: 'Contrato de licencia',
    titulo: 'Contrato de licencia DKitchen · Business Box',
    version: 'v2.0',
    fecha: '07/12/2026',
    estado: 'borrador',
    resumen: `Licencia de uso para vender y operar los productos de DKitchen con Central, la web con enlace propio y la Academia, sin recibir el código del motor. ${eur(LICENCIA.lanzamiento)} + IVA durante ${LICENCIA.diasLanzamiento} días desde el dossier o la reunión (después ${eur(LICENCIA.normal)} + IVA). Cada parte cobra en su propia pasarela; comisión del ${LICENCIA.comision.signatureYMarcas} % / ${LICENCIA.comision.resto} % con factura mensual y cargo automático, ${LICENCIA.mesesSinComision} primeros meses sin comisión. Alineado con el dossier v14.`,
    partes: [
      TITULAR,
      'D./Dña. o la sociedad [[nombre o razón social del licenciado]], con NIF/CIF [[NIF]] y domicilio en [[dirección]] (en adelante, «el Licenciado»)',
    ],
    clausulas: [
      { n: '1', titulo: 'Objeto', texto: [
        'DKitchen concede al Licenciado una licencia de uso, no exclusiva y personal, para comercializar y dar servicio con los productos de DKitchen (Carta digital QR, DKitchen Signature, Experience, Auditoría de canales, marcas virtuales y servicios extra) usando las herramientas del sistema: su acceso a Central, su código de vendedor, su enlace y QR personales hacia la web de DKitchen en modo escaparate limpio, la Academia, los guiones, los manuales y los contratos tipo.',
        'La licencia no incluye el código fuente del Motor, de Central ni de la web, ni ningún derecho sobre ellos más allá del uso aquí descrito.',
      ] },
      { n: '2', titulo: 'Precio y forma de pago', texto: [
        `Pago único de ${eur(LICENCIA.lanzamiento)} + IVA si se paga dentro de los ${LICENCIA.diasLanzamiento} días naturales siguientes a la entrega del dossier o a la reunión con DKitchen (fecha anotada en el Anexo A); pasado ese plazo, ${eur(LICENCIA.normal)} + IVA.`,
        'DKitchen envía este contrato al Licenciado antes del pago para que lo revise. El pago se hace con el enlace de pago de DKitchen y supone la aceptación del contrato, que queda registrada con la fecha, la IP y la versión del texto.',
        'La licencia no tiene cuota mensual fija: DKitchen solo cobra la comisión de la cláusula 5.',
      ] },
      { n: '3', titulo: 'Qué recibe el Licenciado', texto: [
        'Al confirmarse el pago, accesos inmediatos a su zona de Central, su código de vendedor y su enlace y QR personales.',
        'Una sesión de puesta en marcha en la que se deja configurada con él su propia pasarela de cobro (Stripe), con guía visual. El Licenciado introduce siempre sus propios datos y credenciales; DKitchen nunca los conoce ni los guarda.',
        `La formación paso a paso de la Academia, ${LICENCIA.acompanamientoMeses} meses de acompañamiento, clases grupales de avance y apoyo cada 15 días y asistentes de IA especializados disponibles 24 horas para dudas operativas, comerciales y de configuración.`,
        'Soporte directo con una persona, gratuito y continuo mientras la licencia esté vigente, y todas las actualizaciones del sistema sin coste adicional.',
      ] },
      { n: '4', titulo: 'Cobros: cada parte cobra en su propia pasarela', texto: [
        'El Licenciado vende a sus clientes en su propio nombre, cobra en su propia pasarela de pago y les factura. Las obligaciones fiscales con sus clientes son suyas.',
        'Los comensales de los negocios pagan sus pedidos en la pasarela del propio negocio. DKitchen nunca recibe, retiene ni gestiona el dinero de los clientes del Licenciado ni el de sus comensales.',
        'El Licenciado aplica los precios oficiales que figuran en Central. Puede hacer descuentos de hasta un 5 %, o de hasta un 10 % con autorización previa de DKitchen.',
      ] },
      { n: '5', titulo: 'Comisión de DKitchen', texto: [
        `DKitchen cobra al Licenciado una comisión sobre los importes que este cobre a sus clientes por los productos y servicios de DKitchen, sin IVA: el ${LICENCIA.comision.signatureYMarcas} % en Signature y marcas virtuales, y el ${LICENCIA.comision.resto} % en Carta digital QR, Experience, extras y Auditoría.`,
        `Los ${LICENCIA.mesesSinComision} primeros meses desde la fecha de pago de la licencia no se cobra comisión.`,
        'Central calcula cada mes lo cobrado por el Licenciado a cada cliente. DKitchen emite una factura mensual con la comisión dentro de los 5 primeros días del mes siguiente y la carga automáticamente en el medio de pago que el Licenciado deja domiciliado. El Licenciado ve en todo momento el detalle en su zona de Central.',
        'La comisión corre solo mientras los clientes del Licenciado paguen. Si el Licenciado deja de vender, no paga nada.',
      ] },
      { n: '6', titulo: 'Estabilidad de las condiciones', texto: [
        `Los porcentajes de comisión y las condiciones de este contrato se mantienen estables. Cualquier cambio se comunica por escrito con ${LICENCIA.preavisoCambiosDias} días de preaviso; si el Licenciado no lo acepta, puede resolver el contrato sin coste antes de que entre en vigor.`,
      ] },
      { n: '7', titulo: 'Impago de la comisión', texto: [
        'Si el cargo de una factura de comisión falla, DKitchen avisa y lo reintenta. Si a los 15 días no está pagada, DKitchen puede suspender el acceso del Licenciado a Central.',
        'Si a los 30 días sigue sin pagarse, DKitchen puede resolver la licencia y asumir directamente el servicio a los clientes del Licenciado para que ninguno se quede sin él, sin que nazca derecho a indemnización. Las comisiones devengadas siguen siendo exigibles.',
      ] },
      { n: '8', titulo: 'Impago de los clientes del Licenciado', texto: [
        'Si un cliente no paga al Licenciado, el sistema aplica el calendario de impago fijado en las condiciones del servicio (aviso, periodo de gracia, solo lectura y baja), tanto en la Carta digital QR como en Signature. El cliente pierde el acceso en ese plazo.',
      ] },
      { n: '9', titulo: 'Atribución de clientes y protección de 90 días', texto: [
        'Es del Licenciado todo cliente que se dé de alta con su código de vendedor, por su enlace o su QR personales, o desde los formularios y pagos de la web abiertos con ese enlace.',
        `Además, si un negocio al que el Licenciado ha enviado una propuesta o una demo personalizada desde Central, registrada en el sistema, contrata directamente en la web de DKitchen en los ${LICENCIA.proteccionDias} días siguientes, la venta y su comisión se asignan al Licenciado. El solo registro de un negocio en el CRM no da esta protección.`,
        'No hay zonas exclusivas. Si dos vendedores reclaman el mismo cliente, prevalece el primer envío registrado de propuesta o demo; los casos dudosos los resuelve DKitchen con los registros del sistema.',
      ] },
      { n: '10', titulo: 'Diseño de las apps Signature', texto: [
        `El diseño de marca de cada app Signature lo ejecuta el estudio de DKitchen mediante un formulario cerrado: ${eur(LICENCIA.disenoEstudio.app)} + IVA por app, o ${eur(LICENCIA.disenoEstudio.conSoporte)} + IVA con soporte y cambios durante ${LICENCIA.disenoEstudio.mesesSoporte} meses, en el plazo de 15 días hábiles.`,
        'El módulo de autodiseño con asistente de IA, cuando esté disponible, llegará al Licenciado como actualización gratuita incluida en la licencia.',
      ] },
      { n: '11', titulo: 'Propiedad intelectual y uso correcto', texto: [
        'El Motor, Central, la web, la marca DKitchen, el dominio, los contenidos de la Academia, los guiones y los contratos tipo son de DKitchen.',
        'El Licenciado no puede copiarlos, revenderlos fuera de esta licencia, sublicenciarlos, aplicarles ingeniería inversa, ni eludir el sistema para dar servicio o cobrar a clientes al margen de él. El uso de la marca DKitchen se limita a presentar los productos.',
      ] },
      { n: '12', titulo: 'Clientes y protección de datos', texto: [
        'Ante sus clientes, el proveedor es el Licenciado. DKitchen es el proveedor tecnológico y trata los datos como encargado o subencargado del tratamiento (artículo 28 del RGPD), según el contrato de encargado que se firma con cada cliente.',
        'El Licenciado trata los datos de sus prospectos y clientes cumpliendo el RGPD y la LSSI, como le enseña la Academia.',
      ] },
      { n: '13', titulo: 'Continuidad', texto: [
        'Si DKitchen cesa su actividad, las apps Signature activas se traspasan a las propias cuentas de cada negocio o del Licenciado, y se entrega el código desplegado de sus clientes, para que el servicio continúe sin cortes.',
        'El cliente final que deja el mantenimiento recibe únicamente el código desplegado de su propia app (la capa cliente y la configuración de su marca) y la copia de sus datos. El Motor central multicliente no se cede en ningún caso.',
      ] },
      { n: '14', titulo: 'Traspaso de la licencia', texto: [
        'El Licenciado puede vender o traspasar su licencia y su cartera previa autorización escrita de DKitchen, que verifica al nuevo titular y actualiza sus datos fiscales y de cobro.',
      ] },
      { n: '15', titulo: 'Sin devolución', texto: [
        'Por la naturaleza digital del servicio y el acceso inmediato a todo el sistema, el precio de la licencia no se devuelve una vez activados los accesos y la formación. El Licenciado dispone antes del pago de 15 días y de este contrato para decidir.',
        'Si el Licenciado actúa como consumidor, al pagar presta su consentimiento expreso a que el acceso empiece de inmediato y reconoce que, con ello, pierde el derecho de desistimiento, conforme al artículo 103.m) del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios.',
      ] },
      { n: '16', titulo: 'Sin promesa de ingresos', texto: [
        'DKitchen entrega la herramienta, la formación y el acompañamiento. No promete ni garantiza ingresos, ventas, ahorros ni resultados: dependen del trabajo del Licenciado y del mercado.',
      ] },
      { n: '17', titulo: 'Duración y fin', texto: [
        'El contrato es indefinido. El Licenciado puede terminarlo cuando quiera con un aviso por escrito; se liquidan las comisiones devengadas hasta ese momento.',
        'Cualquiera de las partes puede resolverlo por incumplimiento grave de la otra que no se corrija en 15 días desde el aviso. Al terminar, el Licenciado deja de usar el sistema y la marca, y DKitchen garantiza el servicio a sus clientes según la cláusula 13.',
      ] },
      { n: '18', titulo: 'Responsabilidad', texto: [
        'DKitchen responde de prestar el servicio con diligencia profesional. Salvo dolo o culpa grave, su responsabilidad total se limita a lo pagado por el Licenciado en los 12 meses anteriores al hecho. Ninguna parte responde del lucro cesante ni de fallos de terceros ajenos a su control.',
      ] },
      { n: '19', titulo: 'Confidencialidad', texto: [
        'Las partes guardan secreto sobre la información no pública que conozcan por este contrato (condiciones, datos de clientes, funcionamiento interno del sistema) durante el contrato y 3 años después.',
      ] },
      { n: '20', titulo: 'Ley, tribunales y firma', texto: [
        'Se aplica la ley española. Para cualquier controversia, las partes se someten a los juzgados del domicilio de DKitchen, salvo que el Licenciado sea consumidor, en cuyo caso será el de su domicilio. Las partes firman de forma electrónica; DKitchen guarda la aceptación con la fecha, la IP y la versión del texto.',
      ] },
    ],
    anexo: [
      { campo: 'Licenciado (nombre o razón social, NIF, domicilio)', valor: '[[desde los datos del pago]]' },
      { campo: 'Fecha de entrega del dossier o de la reunión', valor: '[[desde la ficha en Central]]' },
      { campo: 'Precio aplicado', valor: `${eur(LICENCIA.lanzamiento)} + IVA (lanzamiento, ${LICENCIA.diasLanzamiento} días) o ${eur(LICENCIA.normal)} + IVA` },
      { campo: 'Comisión', valor: `${LICENCIA.comision.signatureYMarcas} % Signature y marcas · ${LICENCIA.comision.resto} % QR, Experience, extras y Auditoría · factura mensual con cargo automático` },
      { campo: 'Meses sin comisión', valor: `${LICENCIA.mesesSinComision} desde la fecha de pago` },
      { campo: 'Código de vendedor', valor: '[[asignado al dar de alta la licencia]]' },
      { campo: 'Fecha de pago y de firma', valor: '[[desde Stripe y el registro de aceptación]]' },
      { campo: 'Versión del texto', valor: 'v2.0 · 07/12/2026' },
    ],
    firmas: ['Por DKitchen', 'El Licenciado'],
  },
];

export const contratoDe = (id: string) => CONTRATOS.find((c) => c.id === id) ?? CONTRATOS[0];

/** Huecos que quedan por decidir o rellenar (lo que hay entre [[ ]]). */
export function huecos(c: Contrato): string[] {
  const todo = [...c.partes, ...c.clausulas.flatMap((x) => x.texto), ...c.anexo.map((a) => a.valor)].join(' ');
  return [...new Set([...todo.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].trim()))];
}

/** Contratos que ve el cliente antes de pagar (el del comercial es interno). */
export const PUBLICOS = new Set<Contrato['id']>(['signature', 'encargado', 'qr', 'experience', 'particulares', 'licencia']);

/**
 * Qué contratos firma el cliente con cada cobro (01/11/2026, automatización de Alex), según la
 * metadata que el servidor pone en Stripe: producto y, en los enlaces de Central, servicios.
 */
export function contratosDeCobro(meta: Record<string, string | undefined>): Contrato['id'][] {
  const p = meta.producto ?? '';
  const ids = new Set<Contrato['id']>();
  if (['qr-menu', 'qr-upgrade', 'fundador'].includes(p)) ids.add('qr');
  else if (p === 'nucleo-operativo') ids.add('signature');
  else if (p === 'experience') ids.add('experience');
  else if (p === 'licencia') ids.add('licencia');
  else if (p === 'enlace-admin') {
    for (const sv of String(meta.servicios ?? '').split(',')) {
      if (sv === 'qr') ids.add('qr');
      else if (sv === 'signature') ids.add('signature');
      else if (sv === 'experience') ids.add('experience');
      else if (sv) ids.add('particulares');
    }
  }
  if (!ids.size) ids.add('particulares');
  if (ids.has('qr') || ids.has('signature') || ids.has('experience')) ids.add('encargado');
  return [...ids];
}

/** Rellena los huecos [[…]] que se conocen; los demás quedan a la vista. */
export function rellenar(c: Contrato, valores: Record<string, string>): Contrato {
  const f = (t: string) => t.replace(/\[\[([^\]]+)\]\]/g, (m, k: string) => valores[k.trim()] ?? m);
  return {
    ...c,
    partes: [f(c.partes[0]), f(c.partes[1])],
    clausulas: c.clausulas.map((x) => ({ ...x, texto: x.texto.map(f) })),
    anexo: c.anexo.map((a) => ({ ...a, valor: f(a.valor) })),
  };
}
