'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcademia } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { empezarDiario, corregirDiario, type TarjetaRepaso, type PreguntaVista } from '@/lib/academia/motor';

/** Entrenador diario (0137): la base guarda cada respuesta, mueve la tarjeta de caja y lleva la racha. */
type Mio = { tarjetas: TarjetaRepaso[]; completos: number; racha: number; hoy: number };
const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

type Dias = { completos: number; racha: number; hoy: number };
type Corregida = NonNullable<ReturnType<typeof corregirDiario>>;

export async function empezarDiarioAction(tipo: 'repaso' | 'reloj'): Promise<{ error?: string; token?: string; preguntas?: PreguntaVista[] }> {
  const jwt = await exigirAcademia();
  if (tipo !== 'repaso' && tipo !== 'reloj') return { error: 'Ejercicio no válido.' };
  try {
    const mio = await comoCliente(jwt, async (c) => (await c.query<{ j: Mio }>('SELECT dk.repaso_mio() AS j')).rows[0].j);
    return empezarDiario(tipo, mio.tarjetas ?? [], hoyMadrid());
  } catch { return { error: 'No se pudo preparar el ejercicio. Inténtalo de nuevo.' }; }
}

export async function responderDiarioAction(token: string, id: string, opcion: number, ms: number): Promise<{ error?: string; resultado?: Corregida; dias?: Dias }> {
  const jwt = await exigirAcademia();
  const r = corregirDiario(String(token), String(id).slice(0, 24), Number(opcion), Math.round(Number(ms) || 0));
  if (!r) return { error: 'El ejercicio ha caducado. Empieza de nuevo.' };
  try {
    const dias = await comoCliente(jwt, async (c) => (await c.query<{ d: Dias }>(
      'SELECT dk.repaso_anotar($1, $2, $3, $4) AS d', [id, r.acierto, r.tipo, Math.min(Math.max(Math.round(Number(ms) || 0), 0), 600000)])).rows[0].d);
    revalidatePath('/academia');
    return { resultado: r, dias };
  } catch (e) {
    const limite = String((e as Error)?.message ?? '').includes('límite diario');
    return { error: limite ? 'Has llegado al límite de práctica de hoy. Mañana más.' : 'No se pudo guardar la respuesta.', resultado: r };
  }
}
