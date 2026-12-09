'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { enviarCorreoCliente, escaparHtml } from '@/lib/email';

const RUTA = '/admin-dkitchen/licenciados';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOMBRES: Record<string, string> = { sumup: 'SumUp', revolut: 'Revolut Business', kungfupay: 'KungfuPay', otra: 'otra pasarela' };

/** Dirección aprueba o rechaza una solicitud de otra pasarela (dk.admin_pasarela_responder exige es_direccion). */
export async function responderPasarelaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = String(f.get('id') ?? ''), estado = String(f.get('estado') ?? ''), respuesta = String(f.get('respuesta') ?? '').trim().slice(0, 600);
  if (!UUID.test(id) || !['aprobada', 'rechazada'].includes(estado)) redirect(`${RUTA}?e=1`);
  let d: { pasarela: string; email: string; nombre: string } | null = null;
  try {
    d = (await comoCliente(jwt, async (c) => (await c.query<{ v: { pasarela: string; email: string; nombre: string } }>('SELECT dk.admin_pasarela_responder($1, $2, $3) AS v', [id, estado, respuesta])).rows[0]?.v)) ?? null;
  } catch (e) {
    console.error('Licenciados: no se pudo responder la solicitud de pasarela', e);
    redirect(`${RUTA}?e=1`);
  }
  if (d?.email) {
    await enviarCorreoCliente(d.email, `Tu solicitud de ${NOMBRES[d.pasarela] ?? 'pasarela'}: ${estado === 'aprobada' ? 'aprobada' : 'no aprobada'}`,
      `<p>Hola ${escaparHtml(d.nombre)}:</p><p>Tu solicitud para cobrar también con <strong>${escaparHtml(NOMBRES[d.pasarela] ?? 'otra pasarela')}</strong> está <strong>${estado === 'aprobada' ? 'aprobada' : 'no aprobada'}</strong>.</p>${respuesta ? `<p style="white-space:pre-wrap">${escaparHtml(respuesta)}</p>` : ''}<p>Lo tienes también en Mi Agencia, sección «Cobro».</p>`,
      { titulo: 'Respuesta a tu solicitud', boton: { texto: 'Abrir Mi Agencia', url: 'https://agencia.dkitchencorporate.es/socio/cobro' } }).catch((e) => console.error('Licenciados: aviso no enviado', e));
  }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=1`);
}

/** 0137: certificar a mano SOLO una licencia de prueba (queda en auditoría con el motivo). Un licenciado real se certifica en la Academia. */
export async function certificarPruebaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = String(f.get('id') ?? ''), motivo = String(f.get('motivo') ?? '').trim().slice(0, 300);
  if (!UUID.test(id) || motivo.length < 5) redirect(`${RUTA}?e=motivo`);
  try {
    await comoCliente(jwt, (c) => c.query('SELECT dk.admin_licencia_certificar($1, $2)', [id, motivo]));
  } catch (e) {
    console.error('Licenciados: no se pudo certificar', e);
    redirect(`${RUTA}?e=1`);
  }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=certificada`);
}
