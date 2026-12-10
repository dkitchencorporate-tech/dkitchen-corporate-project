import 'server-only';
import { cache } from 'react';
import { comoCliente } from '@/lib/db';

/**
 * Mi Agencia operativa (0140, 09/12/2026 · decisiones de Alex): orden del día, tareas y plan semanal del licenciado.
 * Todo pasa por funciones de la base (cada licenciado solo ve lo suyo; Central lo ve todo en «Agencias»).
 */
export type TipoTarea = 'tarea' | 'visita' | 'llamada' | 'seguimiento' | 'formacion' | 'gestion';
export const TIPOS_TAREA: Record<TipoTarea, string> = {
  visita: 'Visita', llamada: 'Llamada', seguimiento: 'Seguimiento', tarea: 'Tarea', formacion: 'Formación', gestion: 'Gestión',
};

export type Tarea = {
  id: string; titulo: string; detalle?: string | null; tipo: TipoTarea; fecha: string | null; hora: string | null;
  prioridad: 1 | 2 | 3; prospecto: string | null; negocio: string | null; hecha_en?: string | null; vencida?: boolean;
};
export type Seguimiento = { id: string; nombre: string; zona: string; estado: string; accion: string | null; fecha: string; telefono: string | null; vencido: boolean };
export type Dia = {
  hoy: string;
  plan: { visitas: number; contactos: number; zona: string | null; propio: boolean };
  semana: { visitas: number; contactos: number; altas: number };
  tareas: Tarea[];
  seguimientos: Seguimiento[];
  ruta: { id: string; nombre: string; direccion: string | null; estado: string }[];
  calientes: { id: string; nombre: string; vista_en: string; vistas: number }[];
  tickets: number;
  repaso: { completos: number; racha: number; hoy: number };
};
export type DiaSemana = {
  dia: string;
  tareas: { id: string; titulo: string; tipo: TipoTarea; hora: string | null; hecha: boolean }[];
  seguimientos: { id: string; nombre: string; accion: string | null }[];
  ruta: number;
};

export const hoyMadrid = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
export function lunesDe(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export const sumarDias = (fecha: string, n: number) => {
  const d = new Date(`${fecha}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};

/** Una sola lectura por página: la usan el menú (avisos) y la pantalla. */
export const agenciaHoy = cache(async (jwt: string): Promise<Dia | null> =>
  comoCliente(jwt, async (c) => (await c.query<{ v: Dia | null }>('SELECT dk.agencia_hoy() AS v')).rows[0]?.v ?? null));

export async function misTareas(jwt: string, desde: string | null = null, hasta: string | null = null): Promise<Tarea[]> {
  return comoCliente(jwt, async (c) => (await c.query<{ v: Tarea[] }>('SELECT dk.agencia_tareas_mias($1::date, $2::date) AS v', [desde, hasta])).rows[0]?.v ?? []);
}

export async function miSemana(jwt: string, lunes: string): Promise<DiaSemana[]> {
  return comoCliente(jwt, async (c) => (await c.query<{ v: DiaSemana[] | null }>('SELECT dk.agencia_semana($1::date) AS v', [lunes])).rows[0]?.v ?? []);
}

/** Sus negocios abiertos de Prospección (dk.prosp_lista ya filtra por dueño), para enlazar una tarea a un negocio. */
export async function misProspectosParaTareas(jwt: string): Promise<{ id: string; nombre: string }[]> {
  return comoCliente(jwt, async (c) => (await c.query<{ l: { id: string; nombre: string; estado: string }[] | null }>('SELECT dk.prosp_lista(NULL, NULL) AS l')).rows[0]?.l ?? [])
    .then((l) => l.filter((p) => p.estado !== 'cliente' && p.estado !== 'descartado').slice(0, 300).map(({ id, nombre }) => ({ id, nombre })))
    .catch(() => []);
}
