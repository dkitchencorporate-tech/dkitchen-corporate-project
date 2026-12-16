/**
 * Crecimiento, guía y apoyo (Alex, 16/12/2026): lecturas, historias y lecciones que Claude recomienda.
 * Zona privada de Central. Los enlaces gratuitos van primero; los de pago, a la búsqueda de la tienda.
 */
export type Recurso = { titulo: string; autor?: string; porque: string; gratis?: { t: string; url: string }; pago?: { t: string; url: string } };
export type Bloque = { id: string; nombre: string; lema: string; recursos: Recurso[] };

const amazon = (q: string) => `https://www.amazon.es/s?k=${encodeURIComponent(q)}`;
const EBIBLIO = { t: 'Préstamo gratis en eBiblio (biblioteca pública)', url: 'https://ebiblio.es' };

export const BLOQUES: Bloque[] = [
  {
    id: 'vender', nombre: 'Vender y negociar', lema: 'Que vengan a ti y necesiten de ti.',
    recursos: [
      { titulo: 'Rompe la barrera del no (Never Split the Difference)', autor: 'Chris Voss', porque: 'Negociar desde la calma y el poder: quién necesita a quién, preguntas calibradas y saber levantarse de la mesa.', gratis: EBIBLIO, pago: { t: 'Comprar', url: amazon('Rompe la barrera del no Chris Voss') } },
      { titulo: '$100M Offers', autor: 'Alex Hormozi', porque: 'Cómo construir una oferta tan buena que el cliente se siente tonto diciendo que no. Sin rebajas, con valor.', gratis: { t: 'Web del autor (recursos gratuitos)', url: 'https://www.acquisition.com' }, pago: { t: 'Comprar', url: amazon('100M Offers Hormozi español') } },
      { titulo: 'The Mom Test', autor: 'Rob Fitzpatrick', porque: 'Cómo hablar con un dueño de restaurante para sacar la verdad, no cumplidos.', gratis: { t: 'Web del libro', url: 'https://www.momtestbook.com' }, pago: { t: 'Comprar', url: amazon('The Mom Test Rob Fitzpatrick') } },
      { titulo: 'Influencia', autor: 'Robert Cialdini', porque: 'Escasez, autoridad y prueba social bien usadas: los activadores que mueven a decidir.', gratis: EBIBLIO, pago: { t: 'Comprar', url: amazon('Influencia Cialdini') } },
    ],
  },
  {
    id: 'historias', nombre: 'Historias de quien empezó sin nada', lema: 'No para copiarlas: para saber que el camino existe.',
    recursos: [
      { titulo: 'Nunca te pares (Shoe Dog)', autor: 'Phil Knight', porque: 'Años vendiendo zapatillas desde un coche, sin dinero y al borde de la quiebra, antes de Nike.', gratis: EBIBLIO, pago: { t: 'Comprar', url: amazon('Nunca te pares Phil Knight') } },
      { titulo: 'MAKE', autor: 'Pieter Levels', porque: 'Un fundador solo, sin equipo ni inversores, con muchos proyectos fallidos antes de los que funcionaron.', gratis: { t: 'Web del libro', url: 'https://readmake.com' }, pago: { t: 'Comprar', url: 'https://readmake.com' } },
      { titulo: 'Sara Blakely (Spanx)', porque: 'Siete años vendiendo máquinas de fax puerta a puerta: la escuela del «no» antes de crear su empresa.', gratis: { t: 'Podcast How I Built This (gratis)', url: 'https://www.npr.org/podcasts/510313/how-i-built-this' } },
      { titulo: 'Jan Koum (WhatsApp)', porque: 'Emigró adolescente, vivió con ayudas para comer y construyó WhatsApp sin ruido ni marketing.', gratis: { t: 'Buscar su historia', url: 'https://es.wikipedia.org/wiki/Jan_Koum' } },
    ],
  },
  {
    id: 'mente', nombre: 'Mente y apoyo', lema: 'Sostener al que sostiene el negocio.',
    recursos: [
      { titulo: 'El hombre en busca de sentido', autor: 'Viktor Frankl', porque: 'Para los días negros: el sentido como lo que te mantiene en pie.', gratis: EBIBLIO, pago: { t: 'Comprar', url: amazon('El hombre en busca de sentido Frankl') } },
      { titulo: 'Médico de cabecera', porque: 'La depresión es real y se trata. Es gratis en la sanidad pública y forma parte del plan, no es un paréntesis.' },
      { titulo: 'Línea 024', porque: 'Atención 24 horas, gratuita y confidencial, si algún día pesa demasiado.', gratis: { t: 'Llamar al 024', url: 'tel:024' } },
    ],
  },
];

/** Lecciones extraídas de los vídeos de referencia que pasó Alex (análisis en Alex-DK/45 y 46). */
export const LECCIONES = [
  { titulo: '20.000 € al mes es una división', idea: 'No es una montaña: es una pregunta. ¿A quién ayudo y a cuántos? Los 10 primeros cuestan muchísimo; después ya no inventas, repites.', regla: 'Una oferta, repetida. El día se mide en conversaciones de venta.' },
  { titulo: 'Gana quien puede levantarse de la mesa', idea: 'Negocia con fuerza quien no necesita cerrar. Y el territorio manda: que vengan a tu casa, a tu despacho, a tu terreno.', regla: 'No perseguir ni rogar. Seleccionar: «elegimos 10». Ellos escriben, ellos piden, nosotros decidimos.' },
];
