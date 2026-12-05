import 'server-only';
import { comoCliente } from '@/lib/db';

/**
 * Central → Privado (0133, 05/12/2026): memoria de trabajo de Dirección con el Agente DK.
 * Solo Dirección (dk.es_direccion en la base). NO SE TRANSFIERE al vender DKitchen.
 * El repo es público: aquí no hay contenido, solo la forma de leerlo.
 */
export type Seccion = 'brujula' | 'decision' | 'correccion' | 'tarea' | 'bitacora' | 'documento';
export type EstadoPrivado = 'vigente' | 'sustituida' | 'abierta' | 'en_curso' | 'hecha' | 'bloqueada';
export interface EntradaPrivada {
  id: string; seccion: Seccion; titulo: string; contenido?: string | null; estado: EstadoPrivado;
  quien: 'alex' | 'agente' | 'ambos'; fecha: string; ref: string | null; orden: number;
  creado_en: string; cambiado_en: string | null; largo?: number;
}

export const SECCIONES: [Seccion, string, string][] = [
  ['brujula', 'Brújula', 'El estado vigente: objetivo, comprador, ángulo, reglas y siguiente paso.'],
  ['decision', 'Decisiones', 'Cada decisión de Alex, con fecha y sus palabras.'],
  ['correccion', 'Correcciones', 'Lo que Alex ha corregido al Agente DK, para no repetirlo.'],
  ['tarea', 'Tareas privadas', 'Tareas del giro, separadas de Mis tareas.'],
  ['bitacora', 'Bitácora', 'Un apunte por cada avance, con dónde seguir.'],
  ['documento', 'Biblioteca', 'Análisis, mapas, planes, anuncios y dossier privados.'],
];
export const ESTADOS_TAREA: Record<string, string> = { abierta: 'Abierta', en_curso: 'En curso', hecha: 'Hecha', bloqueada: 'Bloqueada' };
export const QUIEN: Record<EntradaPrivada['quien'], string> = { alex: 'Alex', agente: 'Agente DK', ambos: 'Alex + Agente DK' };

export async function verPrivado(jwt: string): Promise<EntradaPrivada[]> {
  return comoCliente(jwt, async (c) => ((await c.query('SELECT dk.privado_ver() AS r')).rows[0]?.r ?? []) as EntradaPrivada[]);
}
export async function verDocumentoPrivado(jwt: string, id: string): Promise<EntradaPrivada | null> {
  return comoCliente(jwt, async (c) => ((await c.query('SELECT dk.privado_documento($1) AS r', [id])).rows[0]?.r ?? null) as EntradaPrivada | null);
}
export async function nuevaPrivada(jwt: string, seccion: 'decision' | 'correccion' | 'tarea', titulo: string, contenido: string) {
  return comoCliente(jwt, async (c) => { await c.query('SELECT dk.privado_nueva($1, $2, $3)', [seccion, titulo, contenido]); });
}
export async function estadoPrivada(jwt: string, id: string, estado: string) {
  return comoCliente(jwt, async (c) => { await c.query('SELECT dk.privado_estado($1, $2)', [id, estado]); });
}
