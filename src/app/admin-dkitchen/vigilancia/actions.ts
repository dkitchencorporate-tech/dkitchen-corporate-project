'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';

/** Central → Vigilancia (0142): resolver incidencias y suspender o reactivar una licencia. Solo Dirección (lo exige la base). */
const UUID = /^[0-9a-f-]{36}$/i;
const mensaje = (e: unknown) => {
  const x = e as { code?: string; message?: string };
  return x?.code === '22023' ? String(x.message) : x?.code === '42501' ? 'Solo Dirección.' : 'No se pudo guardar. Inténtalo de nuevo.';
};

export async function resolverIncidenciaAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = String(f.get('id') ?? '');
  let error: string | null = UUID.test(id) ? null : 'Incidencia no válida';
  if (!error) {
    try { await comoCliente(jwt, (c) => c.query('SELECT dk.admin_incidencia_resolver($1, $2)', [id, String(f.get('nota') ?? '').slice(0, 1000)])); } catch (e) { error = mensaje(e); }
  }
  revalidatePath('/admin-dkitchen/vigilancia');
  redirect(`/admin-dkitchen/vigilancia?${error ? `e=${encodeURIComponent(error)}` : 'ok=resuelta'}`);
}

export async function suspensionAction(f: FormData) {
  const jwt = await exigirAdmin();
  const id = String(f.get('licencia') ?? '');
  const suspender = f.get('accion') === 'suspender';
  let error: string | null = UUID.test(id) ? null : 'Licencia no válida';
  if (!error) {
    try { await comoCliente(jwt, (c) => c.query('SELECT dk.admin_licencia_suspension($1, $2, $3)', [id, suspender, String(f.get('motivo') ?? '').slice(0, 300)])); } catch (e) { error = mensaje(e); }
  }
  revalidatePath('/admin-dkitchen/vigilancia');
  redirect(`/admin-dkitchen/vigilancia?${error ? `e=${encodeURIComponent(error)}` : suspender ? 'ok=suspendida' : 'ok=reactivada'}`);
}
