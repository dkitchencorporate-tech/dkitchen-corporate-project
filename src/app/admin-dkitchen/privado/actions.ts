'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/guard-admin';
import { nuevaPrivada, estadoPrivada, ESTADOS_TAREA } from '@/lib/privado';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUTA = '/admin-dkitchen/privado';
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);

/** Alex añade una decisión, una corrección o una tarea. La base exige Dirección (dk.es_direccion). */
export async function nuevaPrivadaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const seccion = txt(f, 'seccion', 20), titulo = txt(f, 'titulo', 300), contenido = txt(f, 'contenido', 8000);
  if (!['decision', 'correccion', 'tarea'].includes(seccion)) redirect(`${RUTA}?e=base`);
  if (titulo.length < 2) redirect(`${RUTA}?e=titulo#${seccion}`);
  try { await nuevaPrivada(jwt, seccion as 'decision' | 'correccion' | 'tarea', titulo, contenido); } catch { redirect(`${RUTA}?e=base#${seccion}`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=nueva#${seccion}`);
}

export async function estadoPrivadaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = txt(f, 'id', 40), estado = txt(f, 'estado', 20);
  if (!UUID.test(id) || !(estado in ESTADOS_TAREA)) redirect(`${RUTA}?e=base`);
  try { await estadoPrivada(jwt, id, estado); } catch { redirect(`${RUTA}?e=base#tarea`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=estado#tarea`);
}
