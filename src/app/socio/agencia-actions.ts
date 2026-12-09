'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirSocio } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';

/** Acciones de Mi Agencia (0140): tareas y plan semanal. La base valida dueño, rangos y límites. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const volverA = (f: FormData, defecto: string) => {
  const v = String(f.get('volver') ?? '');
  return /^\/socio(\/[a-z]+)?(\?[\w=&%-]*)?$/.test(v) ? v : defecto;
};
const mensaje = (e: unknown) => {
  const m = e as { code?: string; message?: string };
  if (['22023', '42501', 'P0002', '54000'].includes(m.code ?? '') && m.message) return m.message;
  console.error('Mi Agencia: acción fallida', e);
  return 'No se pudo guardar. Inténtalo de nuevo en unos minutos';
};
const con = (ruta: string, q: string) => `${ruta}${ruta.includes('?') ? '&' : '?'}${q}`;

export async function guardarTareaAction(f: FormData) {
  const jwt = await exigirSocio();
  const volver = volverA(f, '/socio/tareas');
  const id = String(f.get('id') ?? '');
  const prospecto = String(f.get('prospecto') ?? '');
  const fecha = String(f.get('fecha') ?? '');
  const hora = String(f.get('hora') ?? '');
  const prioridad = Number(f.get('prioridad') ?? 2);
  let error: string | null = null;
  try {
    await comoCliente(jwt, (c) => c.query('SELECT dk.agencia_tarea_guardar($1, $2, $3, $4, $5::date, $6::time, $7::smallint, $8)', [
      UUID.test(id) ? id : null,
      String(f.get('titulo') ?? '').trim(),
      String(f.get('detalle') ?? '').trim().slice(0, 1000),
      String(f.get('tipo') ?? 'tarea'),
      /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null,
      /^\d{2}:\d{2}$/.test(hora) ? hora : null,
      [1, 2, 3].includes(prioridad) ? prioridad : 2,
      UUID.test(prospecto) ? prospecto : null,
    ]));
  } catch (e) { error = mensaje(e); }
  revalidatePath('/socio', 'layout');
  redirect(con(volver, error ? `e=${encodeURIComponent(error)}` : 'ok=tarea'));
}

export async function estadoTareaAction(f: FormData) {
  const jwt = await exigirSocio();
  const volver = volverA(f, '/socio/tareas');
  const id = String(f.get('id') ?? '');
  const accion = String(f.get('accion') ?? '');
  let error: string | null = null;
  if (!UUID.test(id) || !['hecha', 'abrir', 'manana', 'borrar'].includes(accion)) error = 'Acción no válida';
  else {
    try { await comoCliente(jwt, (c) => c.query('SELECT dk.agencia_tarea_estado($1, $2)', [id, accion])); } catch (e) { error = mensaje(e); }
  }
  revalidatePath('/socio', 'layout');
  redirect(error ? con(volver, `e=${encodeURIComponent(error)}`) : volver);
}

export async function guardarPlanAction(f: FormData) {
  const jwt = await exigirSocio();
  const visitas = Math.round(Number(f.get('visitas')));
  const contactos = Math.round(Number(f.get('contactos')));
  let error: string | null = null;
  try {
    await comoCliente(jwt, (c) => c.query('SELECT dk.agencia_plan_guardar($1::smallint, $2::smallint, $3)', [
      Number.isFinite(visitas) ? visitas : 0, Number.isFinite(contactos) ? contactos : 0, String(f.get('zona') ?? '').trim().slice(0, 80)]));
  } catch (e) { error = mensaje(e); }
  revalidatePath('/socio', 'layout');
  redirect(error ? `/socio/plan?e=${encodeURIComponent(error)}` : '/socio/plan?ok=plan');
}

/** Código de conducta (0142): último paso de la puesta en marcha. Guarda versión, fecha e IP. */
export async function aceptarConductaAction(f: FormData) {
  const jwt = await exigirSocio();
  const { CONDUCTA_VERSION } = await import('@/lib/conducta-licencia');
  if (f.get('acepto') !== 'si') redirect(`/socio/compromisos?e=${encodeURIComponent('Marca la casilla para aceptar.')}`);
  const { headers } = await import('next/headers');
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || '';
  let error: string | null = null;
  try { await comoCliente(jwt, (c) => c.query('SELECT dk.licencia_conducta_aceptar($1, $2)', [CONDUCTA_VERSION, ip.slice(0, 64)])); } catch (e) { error = mensaje(e); }
  revalidatePath('/socio', 'layout');
  redirect(error ? `/socio/compromisos?e=${encodeURIComponent(error)}` : '/socio/compromisos?ok=1');
}
