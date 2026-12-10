/**
 * Reparto de cada cobro por categoría (contrato de licencia v3, cláusula 5.1). Módulo puro: sin base, sin Stripe y
 * sin imports, para poder probarlo solo. Lo usa la liquidación mensual (src/lib/tarifa-uso.ts).
 */
export type Categoria = 'signatureQr' | 'marcas' | 'experienceAuditoria';

export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  signatureQr: 'Signature y Carta QR',
  marcas: 'Marcas de comida a domicilio',
  experienceAuditoria: 'Experience y Auditoría',
};

const CATEGORIAS = Object.keys(NOMBRE_CATEGORIA) as Categoria[];

/** Producto de la factura (metadata «producto») → categoría de la cláusula 5.1. null = no es de DKitchen. */
export function categoriaDe(producto: string | undefined): Categoria | null {
  const p = String(producto ?? '');
  if (!p || p === 'licencia' || p === 'licencia-pro' || p === 'tarifa-uso') return null;
  if (p === 'experience' || p === 'auditoria') return 'experienceAuditoria';
  if (p.startsWith('marca')) return 'marcas';
  return 'signatureQr';
}

/** Reparto del primer cobro para la metadata de Stripe: «signatureQr:70000,experienceAuditoria:29900» (céntimos sin IVA). */
export const textoReparto = (r: Partial<Record<Categoria, number>>): string =>
  CATEGORIAS.filter((c) => Math.round(r[c] ?? 0) > 0).map((c) => `${c}:${Math.round(r[c] ?? 0)}`).join(',');

/**
 * Reparte la base de una factura entre categorías (10/12/2026). Un enlace de Central puede llevar varios servicios en
 * el mismo cobro: antes iba entero como Signature/QR. Solo el PRIMER cobro puede mezclar; las renovaciones de un
 * enlace de Central son siempre la cuota de la Carta QR o de Signature. La suma de las partes es exactamente la base.
 */
export function repartirCobro(meta: Record<string, string | undefined>, base: number, primerCobro: boolean): { categoria: Categoria; base: number }[] {
  const propia = categoriaDe(meta.producto);
  if (!propia || base <= 0) return [];
  if (!primerCobro) return [{ categoria: propia, base }];

  let pesos = String(meta.reparto ?? '').split(',').map((x) => x.split(':'))
    .map(([c, n]) => ({ categoria: c as Categoria, peso: Number(n) }))
    .filter((x) => CATEGORIAS.includes(x.categoria) && Number.isFinite(x.peso) && x.peso > 0);
  // Enlaces creados antes de guardar el reparto: si todo lo vendido es Experience o Auditoría, su categoría es esa.
  if (!pesos.length && meta.producto === 'enlace-admin') {
    const servicios = String(meta.servicios ?? '').split(',').filter(Boolean);
    if (servicios.length && servicios.every((s) => s === 'experience' || s === 'auditoria')) pesos = [{ categoria: 'experienceAuditoria', peso: 1 }];
  }
  if (!pesos.length) return [{ categoria: propia, base }];

  const total = pesos.reduce((s, x) => s + x.peso, 0);
  let resto = base;
  return pesos.map((x, i) => {
    const parte = i === pesos.length - 1 ? resto : Math.round((base * x.peso) / total);
    resto -= parte;
    return { categoria: x.categoria, base: parte };
  }).filter((x) => x.base > 0);
}
