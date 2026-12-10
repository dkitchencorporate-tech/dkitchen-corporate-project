import 'server-only';
import { cache } from 'react';
import { miLicenciaVista } from '@/lib/licencia-cobro';
import { listaProspectos } from '@/lib/prospeccion';
import type { Estado } from '@/lib/prospeccion-catalogo';
import { misClientes } from '@/lib/socio';
import { calcularMes, mesAnterior } from '@/lib/tarifa-uso';

/**
 * Datos del panel de Mi Agencia (10/12/2026). Todo sale de lo que ya existe: su Stripe (lo cobrado), sus
 * liquidaciones y su CRM. Céntimos, sin IVA. Nada se estima: si un dato no se puede leer, se dice.
 */
export type MesIngresos = { mes: string; base: number; tarifa: number };
export type Ingresos = { conectado: boolean; error: boolean; meses: MesIngresos[] };

/** Últimos seis meses: los cerrados, de sus liquidaciones; el actual (y el anterior si aún no se ha liquidado), de su Stripe. */
export const ingresosAgencia = cache(async (jwt: string): Promise<Ingresos> => {
  const lic = await miLicenciaVista(jwt);
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 7);
  const [a, m] = hoy.split('-').map(Number);
  const lista = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(a, m - 1 - (5 - i), 15)).toISOString().slice(0, 7));
  const porMes = new Map<string, MesIngresos>(lista.map((mes) => [mes, { mes, base: 0, tarifa: 0 }]));
  for (const q of lic?.liquidaciones ?? []) {
    const mes = q.periodo.slice(0, 7);
    if (porMes.has(mes)) porMes.set(mes, { mes, base: q.base, tarifa: q.tarifa });
  }
  let error = false;
  const cuenta = lic?.cobro_listo ? lic.stripe_cuenta : null;
  if (lic && cuenta) {
    const previo = mesAnterior();
    const faltaPrevio = lic.pagado_en.slice(0, 7) <= previo && !lic.liquidaciones.some((q) => q.periodo.startsWith(previo));
    await Promise.all([hoy, ...(faltaPrevio ? [previo] : [])].map(async (mes) => {
      try {
        const c = await calcularMes(cuenta, lic.plan, mes);
        porMes.set(mes, { mes, base: c.base, tarifa: c.tarifa });
      } catch (e) {
        error = true;
        console.error('Panel: no se pudo leer lo cobrado del mes', mes, e);
      }
    }));
  }
  return { conectado: !!cuenta, error, meses: lista.map((mes) => porMes.get(mes) ?? { mes, base: 0, tarifa: 0 }) };
});

const ETAPAS: { nombre: string; estados: Estado[] }[] = [
  { nombre: 'Por contactar', estados: ['por_revisar', 'por_visitar', 'muestra'] },
  { nombre: 'Visitados o con demo', estados: ['visitado', 'demo'] },
  { nombre: 'Con propuesta', estados: ['enviada', 'seguimiento'] },
  { nombre: 'Interesados', estados: ['interesado', 'negociacion'] },
  { nombre: 'Clientes', estados: ['cliente'] },
];
export type Cartera = { etapas: { nombre: string; n: number }[]; enMarcha: number; abiertas: number; clientes: number; activos: number; enPrueba: number };

/** Su embudo (Prospección) y su cartera de clientes. null = no se pudo leer. */
export const carteraAgencia = cache(async (jwt: string): Promise<Cartera | null> => {
  try {
    const [lista, clientes] = await Promise.all([listaProspectos(jwt, null, null), misClientes(jwt)]);
    const vivos = lista ?? [];
    const cuenta = (es: Estado[]) => vivos.filter((p) => es.includes(p.estado)).length;
    return {
      etapas: ETAPAS.map((e) => ({ nombre: e.nombre, n: cuenta(e.estados) })),
      enMarcha: cuenta(['visitado', 'demo', 'enviada', 'seguimiento', 'interesado', 'negociacion']),
      abiertas: vivos.filter((p) => p.propuesta_vistas > 0 && p.estado !== 'cliente' && p.estado !== 'descartado').length,
      clientes: clientes.length,
      activos: clientes.filter((c) => c.estado_acceso === 'activo' && !c.en_prueba).length,
      enPrueba: clientes.filter((c) => c.en_prueba).length,
    };
  } catch (e) {
    console.error('Panel: no se pudo leer la cartera', e);
    return null;
  }
});
