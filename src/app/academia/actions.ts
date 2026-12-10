'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcademia } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import { empezarTest, corregirTest, empezarEscenario, responderEscenario, nivelDe } from '@/lib/academia/motor';
import type { Nivel } from '@/lib/academia/banco';
import { miRuta } from '@/lib/licencia-cobro';
import { corregirPaso, leccionSuperada } from '@/lib/academia/lecciones';

/** Academia (0112): la nota la calcula el servidor; la base la guarda y aplica la espera de 24 h y los permisos. */
const esAlex = (jwt: string) => comoCliente(jwt, async (c) => (await c.query<{ a: boolean }>('SELECT dk.es_alex() AS a')).rows[0]?.a === true).catch(() => false);
const registrar = (jwt: string, bloque: string, version: string, nota: number, aprobado: boolean, notas: unknown, detalle: unknown) =>
  comoCliente(jwt, (c) => c.query('SELECT dk.academia_registrar($1, $2, $3, $4, $5::jsonb, $6::jsonb)', [bloque, version, nota, aprobado, JSON.stringify(notas), JSON.stringify(detalle)]));
const motivo = (e: unknown) => (String((e as Error)?.message ?? '').includes('24 h') ? 'Este bloque descansa hasta mañana: tras dos intentos seguidos, 24 h de pausa ayudan a fijar lo aprendido. Mientras, repasa la lección o practica objeciones.' : 'No se pudo guardar el intento. Inténtalo de nuevo.');

export async function empezarTestAction(nivel: Nivel | 'ALEX', practica = false) {
  const jwt = await exigirAcademia();
  if ((nivel === 'N4' || nivel === 'ALEX') && !(await esAlex(jwt))) return { error: 'Este entrenamiento es solo de dirección.' };
  if (!['N1', 'N2', 'N3', 'N4', 'ALEX'].includes(nivel)) return { error: 'Nivel no válido.' };
  return empezarTest(nivel, practica);
}

export async function entregarTestAction(token: string, respuestas: Record<string, number>, practica = false) {
  const jwt = await exigirAcademia();
  const r = corregirTest(token, respuestas);
  if (!r) return { error: 'El intento ha caducado. Empieza de nuevo.' };
  // Una práctica (solo objeciones) nunca cuenta como test, aunque se envíe como tal.
  if (practica || r.practica) return { resultado: r };
  const alex = r.modo === 'alex';
  try {
    await registrar(jwt, alex ? 'N4' : r.nivel, alex ? 'alex' : 'test', r.nota, r.aprobado, r.dims, { fallos: r.fallos.map((f) => f.donde).slice(0, 20), nivel: nivelDe(r.nota) });
  } catch (e) {
    return { error: motivo(e), resultado: r };
  }
  revalidatePath('/academia');
  revalidatePath('/admin-dkitchen/entrenamiento');
  return { resultado: r };
}

export async function empezarEscenarioAction(id: string, version: 'pie' | 'digital') {
  await exigirAcademia();
  const e = empezarEscenario(id, version === 'digital' ? 'digital' : 'pie');
  return e ?? { error: 'Escenario no encontrado.' };
}

export async function responderEscenarioAction(token: string, opcion: number) {
  const jwt = await exigirAcademia();
  const r = responderEscenario(token, opcion);
  if (!r) return { error: 'El escenario ha caducado. Empieza de nuevo.' };
  if (r.terminado) {
    const x = r.resultado;
    try {
      await registrar(jwt, x.escenario, x.version, x.nota, x.aprobado, x.dims, { regla: x.regla, fallos: x.fallos.map((f) => f.donde) });
    } catch (e) {
      return { ...r, error: motivo(e) };
    }
    revalidatePath('/academia');
    revalidatePath('/admin-dkitchen/entrenamiento');
  }
  return r;
}

/** Bitácora de campo de Alex (0112: solo su usuario, lo comprueba la base). Sin datos personales. */
export async function bitacoraAction(f: FormData) {
  const jwt = await exigirAcademia();
  const campos = ['fecha', 'perfil', 'canal', 'servicio', 'objecion', 'respuesta', 'resultado', 'distinto'];
  const datos = Object.fromEntries(campos.map((k) => [k, String(f.get(k) ?? '').trim().slice(0, 600)]).filter(([, v]) => v));
  if (!datos.objecion && !datos.resultado) return;
  await comoCliente(jwt, (c) => c.query('SELECT dk.academia_bitacora_guardar($1::jsonb)', [JSON.stringify(datos)]));
  revalidatePath('/admin-dkitchen/entrenamiento');
}

/** Lecciones (0116): cada pregunta u «ordenar» se corrige aquí (el navegador no tiene las respuestas). */
export async function comprobarPasoAction(leccion: string, paso: number, respuesta: unknown) {
  await exigirAcademia();
  const r = corregirPaso(String(leccion).slice(0, 4), Number(paso), respuesta);
  return r ?? { ok: false, porque: 'Paso no válido.' };
}

/** Completar una lección: el servidor vuelve a corregir TODO y solo entonces la registra (L1–L8 · leccion). */
export async function completarLeccionAction(leccion: string, respuestas: Record<string, unknown>) {
  const jwt = await exigirAcademia();
  const id = String(leccion).slice(0, 4);
  if (!/^L[1-8]$/.test(id)) return { error: 'Lección no válida.' };
  if (!leccionSuperada(id, respuestas ?? {})) return { error: 'Te falta acertar alguna pregunta de la lección.' };
  // 0137: en orden, y el licenciado no pasa de la L1 sin su cobro listo.
  // 10/12: con el certificado ya dado, la Academia queda abierta entera (repaso en cualquier orden).
  const certificado = !!(await miRuta(jwt).catch(() => null))?.certificada_en;
  const bloqueo = certificado ? null : await comoCliente(jwt, async (c) => (await c.query<{ m: string | null }>('SELECT dk.leccion_permitida($1) AS m', [id])).rows[0]?.m ?? null).catch(() => 'No se pudo comprobar tu avance. Inténtalo de nuevo.');
  if (bloqueo) return { error: bloqueo };
  try {
    await registrar(jwt, id, 'leccion', 100, true, {}, { completada: new Date().toISOString() });
  } catch (e) {
    const m = String((e as Error)?.message ?? '');
    return { error: /firma primero/.test(m) ? 'Firma primero tu contrato de agente.' : 'No se pudo guardar. Inténtalo de nuevo.' };
  }
  revalidatePath('/academia');
  revalidatePath('/admin-dkitchen/comerciales');
  return { ok: true };
}
