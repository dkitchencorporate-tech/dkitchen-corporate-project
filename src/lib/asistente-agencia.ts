import 'server-only';
import { LECCIONES } from '@/lib/academia/lecciones';
import { GUIAS, NOVEDADES } from '@/lib/academia/guias';
import { COMPROMISOS, CONDUCTA_VERSION } from '@/lib/conducta-licencia';
import { LICENCIA, precioVitalicia } from '@/lib/pricing-config';
import { leerJson, llamarGateway, type MensajeAyuda, type MensajeChat } from '@/lib/ayuda-ia';
import type { RutaLicencia } from '@/lib/licencia-cobro';
import type { Dia } from '@/lib/agencia';

/**
 * Asistente de Mi Agencia (0140 · decisión de Alex del 09/12: «asistente IA + ticket»). Mismo motor que la ayuda N1
 * de los restaurantes (Haiku por AI Gateway). Solo sabe lo que le damos: la teoría de la Academia, las condiciones de
 * la licencia y los datos de ESTE licenciado. Si no lo sabe o es un caso especial, propone ticket a DKitchen.
 */
export const DESTINOS_AGENCIA: Record<string, { ruta: string; nombre: string }> = {
  hoy: { ruta: '/socio/hoy', nombre: 'Hoy' },
  clientes: { ruta: '/socio', nombre: 'Mis clientes' },
  prospeccion: { ruta: '/socio/prospeccion', nombre: 'Prospección' },
  tareas: { ruta: '/socio/tareas', nombre: 'Tareas' },
  plan: { ruta: '/socio/plan', nombre: 'Plan' },
  cobro: { ruta: '/socio/cobro', nombre: 'Cobro' },
  fiscal: { ruta: '/socio/cobro#fiscal', nombre: 'Datos fiscales' },
  kit: { ruta: '/socio/kit', nombre: 'Kit de venta' },
  academia: { ruta: '/academia', nombre: 'Academia' },
  buzon: { ruta: '/socio/buzon', nombre: 'Buzón' },
};

const SISTEMA = `Eres el asistente de Mi Agencia, la zona privada de los licenciados de Agencia DKitchen (dkitchencorporate.es).
Hablas con un licenciado: una persona independiente que vende y da servicio con los productos de DKitchen a bares y restaurantes, cobrando con su propia pasarela.

REGLAS
- Responde en español de España, claro y directo, como un compañero con experiencia. Frases cortas. Nada de relleno ni de entusiasmo impostado.
- Usa SOLO el material de abajo (Academia, licencia y datos del licenciado). Si algo no está ahí, dilo y propone enviarlo a DKitchen (ticket).
- Nunca inventes precios, porcentajes, plazos ni funciones. Nunca prometas ingresos ni resultados.
- Fiscalidad, impuestos o temas legales concretos: explica lo que dice el material y recomienda su gestoría; no des asesoría.
- Casos especiales que solo aprueba DKitchen (precio distinto, otra pasarela, devolución, baja, disputa, cambio de contrato, un cliente con un problema técnico que él no puede resolver): marca ticket=true.
- Si un cliente pide descuento o un precio que no es el oficial: di que tú no puedes aplicarlo, recuerda las palancas públicas que sí existen según el material, y marca ticket=true para que DKitchen valore el caso.
- No resuelvas preguntas de los tests ni de los escenarios de la Academia; explica la teoría para que los resuelva él. Cuando hable de un caso real, no menciones tests, escenarios ni notas.
- Si la duda se resuelve en una pantalla de Mi Agencia, indícala en "ir" con una de estas claves: ${Object.keys(DESTINOS_AGENCIA).join(', ')}.

- Nunca escribas en "respuesta" palabras técnicas como ticket, JSON, true o false. Cuando un caso deba verlo DKitchen, dile: «Pulsa "Enviar a DKitchen" aquí debajo y te responden en tu Buzón».

SALIDA: solo un objeto JSON, sin texto alrededor:
{"respuesta": ["línea 1", "línea 2", "..."], "ir": "clave o null", "ticket": false}
Máximo 6 líneas en "respuesta".`;

function academia(): string {
  return LECCIONES.map((l) => {
    const teoria = l.pasos.flatMap((p) => p.tipo === 'teoria'
      ? [`· ${p.titulo}: ${p.parrafos.join(' ')}${p.clave ? ` Clave: ${p.clave}` : ''}${p.bien?.length ? ` Bien: ${p.bien.join(' / ')}` : ''}${p.mal?.length ? ` Mal: ${p.mal.join(' / ')}` : ''}`]
      : []);
    return `## ${l.id} · ${l.titulo}\nObjetivo: ${l.objetivo}\n${teoria.join('\n')}`;
  }).join('\n\n')
    + '\n\n' + GUIAS.map((g) => `## ${g.id} · Guía: ${g.titulo} (${g.donde.texto})\n${g.pasos.map((p, i) => `${i + 1}. ${p}`).join('\n')}\nOjo: ${g.ojo.join(' / ')}`).join('\n\n')
    + '\n\n## Consejos de la calle\n' + NOVEDADES.filter((n) => n.tipo !== 'novedad').map((n) => `· ${n.titulo}: ${n.texto}`).join('\n');
}

function licencia(): string {
  const r = LICENCIA.reparto;
  return [
    `Licencia vitalicia: ${precioVitalicia().toFixed(2).replace('.', ',')} € (IVA incluido; precio de lanzamiento hasta el ${LICENCIA.vitalicia.finLanzamiento}, después ${LICENCIA.vitalicia.normal.toFixed(2).replace('.', ',')} €).`,
    `Licencia Pro: ${LICENCIA.pro.mensual.toFixed(2).replace('.', ',')} € al mes (IVA incluido); cancelación con efecto al final del mes pagado.`,
    `Lo que se queda el licenciado de lo cobrado (sin IVA): vitalicia ${r.vitalicia.signatureQr} % en Signature y Carta QR, ${r.vitalicia.marcas} % en marcas, ${r.vitalicia.experienceAuditoria} % en Experience y Auditoría; Pro ${r.pro.signatureQr} %, ${r.pro.marcas} % y ${r.pro.experienceAuditoria} %. El resto lo factura DKitchen cada mes como tarifa de uso (entre el día 1 y el 5, cargo en su tarjeta domiciliada).`,
    `Garantía: devolución del 100 % dentro de ${LICENCIA.garantiaDias} días desde la compra. Protección de ${LICENCIA.proteccionDias} días de las propuestas y demos que envía desde Mi Agencia.`,
    'Antes de dar altas necesita: cobro listo (Stripe activo y prueba de 1 €), datos fiscales (salen como proveedor en cada contrato automático) y el certificado de la Academia.',
    'Los contratos de sus clientes se generan solos al pagar el alta, con sus datos fiscales como proveedor. Los clientes pagan en su pasarela y la factura sale a su nombre.',
    'Quién cobra a quién: el licenciado cobra su servicio a cada restaurante en su propia pasarela (su Stripe). Lo que el restaurante vende a sus comensales lo cobra el restaurante en su propia pasarela; el licenciado nunca cobra en nombre de un restaurante. DKitchen no cobra a los clientes del licenciado: solo factura al licenciado la tarifa de uso y, si la licencia se resuelve por impago o incumplimiento, pasa a dar el servicio a esos clientes para que ninguno se quede sin él (cláusula 12.3).',
    'Tono con el licenciado: cercano y en positivo. Si le falta un paso, dile cuál es el siguiente y para qué sirve, nunca «no puedes».',
    `Código de conducta del licenciado (${CONDUCTA_VERSION}, Mi cuenta → Mis compromisos; se acepta como último paso de la puesta en marcha, después del cobro, los datos fiscales y el certificado): ${COMPROMISOS.map((x) => `${x.n}. ${x.titulo}`).join('; ')}. Si pregunta por ellos, explícalos con calma y como protección de sus clientes y de su trabajo; si plantea algo que choca con uno (cobrar en efectivo o por Bizum, cambiar precios, desconectar su Stripe, llevarse clientes), dile con amabilidad qué compromiso es, por qué existe y la alternativa correcta. Si su licencia está suspendida, sus clientes siguen con su servicio y se resuelve escribiendo desde el Buzón.`,
    'Entra por agencia.dkitchencorporate.es/entrar con doble factor. Central es solo de DKitchen; el Admin es de los restaurantes.',
  ].join('\n');
}

function datos(nombre: string, ruta: RutaLicencia | null, dia: Dia | null): string {
  const r = ruta;
  return [
    `Nombre: ${nombre}.`,
    r ? `Licencia activa: ${r.activa ? 'sí' : 'no'}. Puede dar altas: ${r.habilitada ? 'sí' : 'no'}.` : 'Sin datos de licencia.',
    r ? `Cobro: Stripe ${r.cobro ? 'listo' : 'pendiente'}, prueba de 1 € ${r.prueba ? 'hecha' : 'pendiente'}. Datos fiscales: ${r.fiscal ? 'guardados' : 'pendientes'}.` : '',
    r ? `Academia: ${r.lecciones}/8 lecciones, ${r.tests}/3 tests al 90 %, ${r.escenarios}/8 escenarios, ${Math.min(r.repaso.completos, 3)}/3 días de Entrenador; certificado: ${r.certificada_en ? 'sí' : 'no'}.` : '',
    dia ? `Semana: ${dia.semana.visitas}/${dia.plan.visitas} visitas, ${dia.semana.contactos}/${dia.plan.contactos} contactos, ${dia.semana.altas} altas. Hoy: ${dia.tareas.length} tareas, ${dia.seguimientos.length} seguimientos, ${dia.calientes.length} propuestas abiertas recientemente, ${dia.tickets} tickets de clientes sin responder.` : '',
  ].filter(Boolean).join('\n');
}

export type RespuestaAgencia = { respuesta: string[]; ir: string | null; ticket: boolean };

export async function responderAgencia(historial: MensajeAyuda[], ctx: { nombre: string; ruta: RutaLicencia | null; dia: Dia | null; modelo?: string | null }): Promise<RespuestaAgencia> {
  const sistema = `${SISTEMA}\n\nACADEMIA (teoría):\n${academia()}\n\nLICENCIA:\n${licencia()}\n\nDATOS DE ESTE LICENCIADO:\n${datos(ctx.nombre, ctx.ruta, ctx.dia)}`;
  const mensajes: MensajeChat[] = [
    { role: 'system', content: sistema },
    ...historial.map((m): MensajeChat => ({ role: m.rol === 'yo' ? 'user' : 'assistant', content: m.texto })),
  ];
  const { bruto, ok } = await llamarGateway(mensajes, { modelo: ctx.modelo, maxTokens: 500 });
  if (!ok) throw new Error('sin respuesta');
  const s = leerJson(bruto) ?? { respuesta: bruto };
  const texto = (Array.isArray(s.respuesta) ? s.respuesta.join('\n') : String(s.respuesta ?? '')).replace(/[*#`_]/g, '').trim();
  if (!texto) throw new Error('sin respuesta');
  return {
    respuesta: texto.split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 8).map((l) => l.slice(0, 420)),
    ir: typeof s.ir === 'string' && DESTINOS_AGENCIA[s.ir] ? s.ir : null,
    ticket: s.ticket === true,
  };
}
