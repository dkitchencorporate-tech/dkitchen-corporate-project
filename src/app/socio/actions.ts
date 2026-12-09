'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { exigirSocio } from '@/lib/guard-admin';
import { misClientes } from '@/lib/socio';
import { COOKIE_PUESTA } from '@/lib/socio-codigo';

/**
 * Abre la puesta a punto de un cliente: el panel normal pasa a mostrar ESE
 * local (obtenerMiRestaurante lee la cookie y la base lo confirma con
 * dk.gestiona). Solo clientes suyos y con permiso del dueño. 12 h como el 2FA.
 */
export async function entrarPuestaAction(formulario: FormData) {
  const jwt = await exigirSocio();
  const id = String(formulario.get('id') ?? '');
  const cliente = (await misClientes(jwt)).find((c) => c.id === id);
  if (!cliente || !cliente.puede_editar) redirect('/socio?e=permiso');
  (await cookies()).set(COOKIE_PUESTA, id, { path: '/', maxAge: 12 * 3600, httpOnly: true, secure: true, sameSite: 'lax' });
  redirect('/panel?pestana=carta');
}

/** El licenciado responde el ticket de un cliente suyo (0136): se guarda, el dueño lo ve en su panel y le llega por correo. */
export async function responderTicketSocioAction(formulario: FormData) {
  const jwt = await exigirSocio();
  const id = String(formulario.get('ticketId') ?? '');
  const respuesta = String(formulario.get('respuesta') ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !respuesta || respuesta.length > 4000) redirect('/socio?e=ticket#tickets');
  const { comoCliente } = await import('@/lib/db');
  let destino: { email: string; asunto: string; restaurante: string } | undefined;
  try {
    destino = await comoCliente(jwt, async (c) => (await c.query<{ email: string; asunto: string; restaurante: string }>(
      'SELECT * FROM dk.socio_responder_ticket($1, $2, $3)', [id, respuesta, formulario.get('cerrar') === 'on'])).rows[0]);
  } catch (e) {
    console.error('Socio: no se pudo responder el ticket', e);
    redirect('/socio?e=ticket#tickets');
  }
  if (destino?.email) {
    const { enviarCorreoCliente, escaparHtml } = await import('@/lib/email');
    await enviarCorreoCliente(destino.email, `Respuesta a tu consulta: ${destino.asunto}`,
      `<p style="margin:0 0 12px">Hola, hemos respondido a tu consulta <strong>«${escaparHtml(destino.asunto)}»</strong> sobre ${escaparHtml(destino.restaurante)}:</p><div style="border-left:3px solid #6E0C2B;background:#F6F5F3;border-radius:8px;padding:14px 16px;white-space:pre-wrap">${escaparHtml(respuesta)}</div><p style="margin:16px 0 0;font-size:14px;color:#6B6560">También la tienes en tu panel, en Soporte.</p>`,
      { titulo: 'Te hemos respondido', boton: { texto: 'Ver en mi panel', url: 'https://dkitchencorporate.es/panel?pestana=soporte' } }).catch((e) => console.error('Socio: aviso de respuesta no enviado', e));
  }
  redirect('/socio?ok=ticket#tickets');
}
