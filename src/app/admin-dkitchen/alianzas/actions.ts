'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/guard-admin';
import { estadoAlianza, registroAlianza, localAlianza, estadoLocalAlianza, ESTADOS_ALIANZA, ESTADOS_LOCAL, TIPOS_REGISTRO } from '@/lib/alianzas';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RUTA = '/admin-dkitchen/alianzas';
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);

export async function estadoAlianzaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = txt(f, 'id', 40), estado = txt(f, 'estado', 30);
  if (!UUID.test(id) || !(estado in ESTADOS_ALIANZA)) redirect(`${RUTA}?e=base`);
  try { await estadoAlianza(jwt, id, estado, txt(f, 'siguiente', 600)); } catch { redirect(`${RUTA}?e=base#a-${id}`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=estado#a-${id}`);
}

export async function registroAlianzaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = txt(f, 'id', 40), tipo = txt(f, 'tipo', 20), resumen = txt(f, 'resumen', 4000), fecha = txt(f, 'fecha', 10);
  if (!UUID.test(id) || !(tipo in TIPOS_REGISTRO)) redirect(`${RUTA}?e=base`);
  if (resumen.length < 2) redirect(`${RUTA}?e=resumen#a-${id}`);
  try { await registroAlianza(jwt, id, FECHA.test(fecha) ? fecha : null, tipo, resumen); } catch { redirect(`${RUTA}?e=base#a-${id}`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=registro#a-${id}`);
}

export async function localAlianzaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = txt(f, 'id', 40), direccion = txt(f, 'direccion', 300), enlace = txt(f, 'enlace', 500);
  const alq = Number.parseInt(txt(f, 'alquiler', 7), 10);
  if (!UUID.test(id)) redirect(`${RUTA}?e=base`);
  if (direccion.length < 3) redirect(`${RUTA}?e=direccion#a-${id}`);
  if (enlace && !/^https?:\/\//i.test(enlace)) redirect(`${RUTA}?e=enlace#a-${id}`);
  try {
    await localAlianza(jwt, id, { direccion, zona: txt(f, 'zona', 120), alquiler: Number.isFinite(alq) && alq >= 0 && alq <= 100000 ? alq : null, enlace, nota: txt(f, 'nota', 1000) });
  } catch { redirect(`${RUTA}?e=base#a-${id}`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=local#a-${id}`);
}

export async function estadoLocalAction(f: FormData) {
  const jwt = await exigirAdmin();
  const local = txt(f, 'local', 40), id = txt(f, 'id', 40), estado = txt(f, 'estado', 20);
  if (!UUID.test(local) || !UUID.test(id) || !(estado in ESTADOS_LOCAL)) redirect(`${RUTA}?e=base`);
  try { await estadoLocalAlianza(jwt, local, estado); } catch { redirect(`${RUTA}?e=base#a-${id}`); }
  revalidatePath(RUTA);
  redirect(`${RUTA}?ok=estado_local#a-${id}`);
}
