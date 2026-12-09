'use server';

import { exigirSocio } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { identidadActual } from '@/lib/sesion';
import { claveDeLimite, limiteSuperado } from '@/lib/limite-frecuencia';
import { escribirBuzon } from '@/lib/buzon';
import { miRuta } from '@/lib/licencia-cobro';
import { agenciaHoy } from '@/lib/agencia';
import { responderAgencia, type RespuestaAgencia } from '@/lib/asistente-agencia';
import type { MensajeAyuda } from '@/lib/ayuda-ia';

/** 30 preguntas al día por licenciado y 1.500 al día entre todos: el gasto de IA queda acotado sin tocar la base. */
const POR_LICENCIADO = 30, GLOBAL = 1500, DIA = 24 * 60 * 60;

const limpiar = (h: unknown): MensajeAyuda[] => (Array.isArray(h) ? h : [])
  .filter((m) => m && (m.rol === 'yo' || m.rol === 'ia') && typeof m.texto === 'string')
  .map((m) => ({ rol: m.rol as MensajeAyuda['rol'], texto: String(m.texto).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 700) }))
  .filter((m) => m.texto)
  .slice(-8);

export type SalidaAsistente = ({ ok: true } & RespuestaAgencia) | { ok: false; motivo: 'tope' | 'apagado' | 'error'; error: string };

export async function preguntarAsistenteAction(historial: MensajeAyuda[]): Promise<SalidaAsistente> {
  const jwt = await exigirSocio();
  const lista = limpiar(historial);
  if (lista.at(-1)?.rol !== 'yo') return { ok: false, motivo: 'error', error: 'Escribe tu duda.' };
  // Interruptor propio de Mi Agencia (0141, en Central → Soporte): si se apaga, queda el envío a DKitchen.
  const modo = await comoCliente(jwt, async (c) => (await c.query<{ agencia: string; modelo: string | null }>('SELECT agencia, modelo FROM dk.ia_agencia_modo()')).rows[0])
    .catch(() => ({ agencia: 'gateway', modelo: null }));
  if (modo?.agencia !== 'gateway') return { ok: false, motivo: 'apagado', error: 'El asistente está en pausa. Envía tu duda a DKitchen y te respondemos por el Buzón.' };
  const yo = await identidadActual().catch(() => null);
  if (!yo?.id) return { ok: false, motivo: 'error', error: 'Tu sesión ha caducado. Vuelve a entrar.' };
  try {
    const [mio, todos] = await Promise.all([
      limiteSuperado(claveDeLimite('asistente-agencia', yo.id), POR_LICENCIADO, DIA),
      limiteSuperado('asistente-agencia-global', GLOBAL, DIA),
    ]);
    if (mio || todos) return { ok: false, motivo: 'tope', error: mio ? 'Has llegado a las 30 preguntas de hoy. Mañana sigues; si es urgente, envíalo a DKitchen.' : 'El asistente está muy solicitado ahora. Envía tu duda a DKitchen.' };
  } catch (e) { console.error('Asistente: freno no disponible', e); }
  try {
    const [ruta, dia] = await Promise.all([miRuta(jwt).catch(() => null), agenciaHoy(jwt).catch(() => null)]);
    const r = await responderAgencia(lista, { nombre: yo.nombre ?? 'licenciado', ruta, dia, modelo: modo.modelo });
    return { ok: true, ...r };
  } catch (e) {
    console.error('Asistente de Mi Agencia:', e);
    return { ok: false, motivo: 'error', error: 'El asistente no ha respondido. Prueba otra vez o envía tu duda a DKitchen.' };
  }
}

/** Ticket a DKitchen: la conversación entra en el Buzón de Central como «pregunta» y la respuesta llega a Mi Agencia → Buzón. */
export async function enviarADKitchenAction(historial: MensajeAyuda[], nota: string): Promise<{ ok: boolean; error?: string }> {
  const jwt = await exigirSocio();
  const lista = limpiar(historial);
  const extra = String(nota ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 800);
  if (!lista.length && !extra) return { ok: false, error: 'Escribe qué necesitas.' };
  const cuerpo = [
    extra && `Nota del licenciado: ${extra}`,
    lista.length ? 'Conversación con el asistente:' : '',
    ...lista.map((m) => `${m.rol === 'yo' ? 'Licenciado' : 'Asistente'}: ${m.texto}`),
  ].filter(Boolean).join('\n').slice(0, 3800);
  try {
    await escribirBuzon(jwt, 'pregunta', cuerpo, '/socio/soporte');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: /demasiados/.test(String((e as Error).message)) ? 'Has enviado muchos mensajes seguidos. Espera un poco.' : 'No se pudo enviar. Inténtalo de nuevo.' };
  }
}
