import 'server-only';
import { comoCliente, comoVisitante } from '@/lib/db';

/**
 * Central → Alianzas (0132): inversores o socios de proyecto (no son clientes ni prospectos).
 * Los datos, la clave y la propuesta de cada alianza viven solo en la base: el repo es público.
 */
export interface LocalAlianza {
  id: string; direccion: string; zona: string | null; alquiler: number | null; enlace: string | null;
  estado: 'candidato' | 'visitado' | 'descartado' | 'elegido'; nota: string | null; creado_en: string;
}
export interface RegistroAlianza { id: string; fecha: string; tipo: 'contacto' | 'llamada' | 'reunion' | 'documento' | 'nota'; resumen: string; }
export interface Alianza {
  id: string; nombre: string; contacto: string | null; perfil: string | null; zona: string | null;
  estado: 'conversacion' | 'buscando_local' | 'negociacion' | 'acuerdo' | 'piloto' | 'en_pausa' | 'descartada';
  clave: string | null; propuesta_activa: boolean; tiene_propuesta: boolean; locales_objetivo: number;
  siguiente_paso: string | null; creado_en: string; cambiado_en: string | null;
  locales: LocalAlianza[]; registro: RegistroAlianza[];
}

export const ESTADOS_ALIANZA: Record<Alianza['estado'], string> = {
  conversacion: 'En conversación', buscando_local: 'Buscando local', negociacion: 'Negociación',
  acuerdo: 'Acuerdo firmado', piloto: 'Piloto en marcha', en_pausa: 'En pausa', descartada: 'Descartada',
};
export const ESTADOS_LOCAL: Record<LocalAlianza['estado'], string> = {
  candidato: 'Candidato', visitado: 'Visitado', descartado: 'Descartado', elegido: 'Elegido',
};
export const TIPOS_REGISTRO: Record<RegistroAlianza['tipo'], string> = {
  contacto: 'Contacto', llamada: 'Llamada', reunion: 'Reunión', documento: 'Documento', nota: 'Nota',
};
export const CLAVE_ALIANZA = /^[a-z0-9-]{16,80}$/;

export async function verAlianzas(jwt: string): Promise<Alianza[]> {
  return comoCliente(jwt, async (c) => (await c.query<{ l: Alianza[] }>('SELECT dk.admin_alianzas() AS l')).rows[0]?.l ?? []);
}
export async function estadoAlianza(jwt: string, id: string, estado: string, siguiente: string) {
  await comoCliente(jwt, (c) => c.query('SELECT dk.admin_alianza_estado($1, $2, $3)', [id, estado, siguiente || null]));
}
export async function registroAlianza(jwt: string, id: string, fecha: string | null, tipo: string, resumen: string) {
  await comoCliente(jwt, (c) => c.query('SELECT dk.admin_alianza_registro_nuevo($1, $2, $3, $4)', [id, fecha, tipo, resumen]));
}
export async function localAlianza(jwt: string, id: string, d: { direccion: string; zona: string; alquiler: number | null; enlace: string; nota: string }) {
  await comoCliente(jwt, (c) => c.query('SELECT dk.admin_alianza_local_nuevo($1, $2, $3, $4, $5, $6)',
    [id, d.direccion, d.zona || null, d.alquiler, d.enlace || null, d.nota || null]));
}
export async function estadoLocalAlianza(jwt: string, local: string, estado: string) {
  await comoCliente(jwt, (c) => c.query('SELECT dk.admin_alianza_local_estado($1, $2)', [local, estado]));
}

/** Página pública /alianza/<clave>: devuelve el HTML solo con la clave exacta y si la propuesta está activa. */
export async function propuestaAlianza(clave: string): Promise<string | null> {
  if (!CLAVE_ALIANZA.test(clave)) return null;
  return comoVisitante(async (c) => (await c.query<{ h: string | null }>('SELECT dk.alianza_propuesta($1) AS h', [clave])).rows[0]?.h ?? null);
}
