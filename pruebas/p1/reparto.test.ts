/**
 * pruebas/p1/reparto.test.ts · 10/12/2026
 * Reparto de los cobros de un licenciado por categoría (contrato de licencia v3, cláusula 5.1) y reglas del alta de
 * Central que lo alimentan. Código real, sin base ni Stripe. Ejecución: npx tsx pruebas/p1/reparto.test.ts
 */
import { categoriaDe, repartirCobro, textoReparto } from '@/lib/reparto';
import { validarYCalcularAlta, type DatosAlta4Pasos } from '@/lib/alta-unica';
import { AUDITORIA_CANALES, BASE_OPERATIVA, EXPERIENCE, LICENCIA } from '@/lib/pricing-config';

let fallos = 0;
const igual = (nombre: string, a: unknown, b: unknown) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (!ok) fallos++;
  console.log(`${ok ? 'ok   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      esperado ${JSON.stringify(b)}\n      recibido ${JSON.stringify(a)}`}`);
};
const tarifaDk = (partes: { categoria: 'signatureQr' | 'marcas' | 'experienceAuditoria'; base: number }[], plan: 'vitalicia' | 'pro') =>
  partes.reduce((s, x) => s + Math.round((x.base * (100 - LICENCIA.reparto[plan][x.categoria])) / 100), 0);

// Categorías
igual('marca → marcas', categoriaDe('marca'), 'marcas');
igual('cuota de marca → marcas', categoriaDe('marca-cuota'), 'marcas');
igual('experience → experienceAuditoria', categoriaDe('experience'), 'experienceAuditoria');
igual('la licencia no entra', repartirCobro({ producto: 'licencia' }, 23000, true), []);

// Alta de Central real → reparto
const base: DatosAlta4Pasos = { local: 'Local', contacto: 'Ana', email: 'ana@example.com', servicios: [], modoInicio: 'pago', modalidadTarifa: 'unico' };
const ctx = { rolAdmin: 'direccion' };
const S = BASE_OPERATIVA.pagoUnico * 100, E = EXPERIENCE.tarifas.primeraVez.precio * 100, A = AUDITORIA_CANALES.precioOferta * 100;
const alta = (d: Partial<DatosAlta4Pasos>) => validarYCalcularAlta({ ...base, ...d }, ctx);
const factura = (d: Partial<DatosAlta4Pasos>) => {
  const r = alta(d);
  if (!r.ok || !r.reparto) throw new Error(r.error);
  return repartirCobro({ producto: 'enlace-admin', servicios: d.servicios?.join(','), reparto: textoReparto(r.reparto) }, Math.round(r.baseEuros! * 100), true);
};

igual('solo Experience', factura({ servicios: ['experience'] }), [{ categoria: 'experienceAuditoria', base: E }]);
igual('Experience vitalicia: DKitchen factura el 30 %', tarifaDk(factura({ servicios: ['experience'] }), 'vitalicia'), Math.round(E * 0.3));
igual('Auditoría Pro: DKitchen factura el 20 %', tarifaDk(factura({ servicios: ['auditoria'] }), 'pro'), Math.round(A * 0.2));
igual('Signature + Experience + Auditoría', factura({ servicios: ['signature', 'experience', 'auditoria'] }), [{ categoria: 'signatureQr', base: S }, { categoria: 'experienceAuditoria', base: E + A }]);
const conDto = factura({ servicios: ['signature', 'experience'], descuentoComercialPct: 5, motivoDescuento: 'Prueba interna' });
const totalDto = Math.round(alta({ servicios: ['signature', 'experience'], descuentoComercialPct: 5, motivoDescuento: 'Prueba interna' }).baseEuros! * 100);
igual('con descuento, las partes suman lo cobrado', conDto.reduce((s, x) => s + x.base, 0), totalDto);
igual('con descuento, la parte de Experience baja en proporción', conDto[1].base, Math.round((totalDto * E) / (S + E)));

// Renovaciones y enlaces antiguos
igual('la renovación de un enlace mixto es Signature/QR', repartirCobro({ producto: 'enlace-admin', reparto: `signatureQr:${S},experienceAuditoria:${E}` }, 9900, false), [{ categoria: 'signatureQr', base: 9900 }]);
igual('enlace antiguo, solo Auditoría', repartirCobro({ producto: 'enlace-admin', servicios: 'auditoria' }, A, true), [{ categoria: 'experienceAuditoria', base: A }]);
igual('enlace suelto de un local', repartirCobro({ producto: 'enlace-admin' }, 4900, true), [{ categoria: 'signatureQr', base: 4900 }]);
igual('céntimos impares: no se pierde ninguno', repartirCobro({ producto: 'enlace-admin', reparto: 'signatureQr:1,experienceAuditoria:2' }, 100, true).reduce((s, x) => s + x.base, 0), 100);

// Signature en 2 cuotas: nunca con otros servicios ni con descuento (se cobraba de menos)
igual('2 cuotas con Experience: no se deja', alta({ servicios: ['signature', 'experience'], modalidadTarifa: 'cuotas' }).ok, false);
igual('2 cuotas con descuento: no se deja', alta({ servicios: ['signature'], modalidadTarifa: 'cuotas', descuentoComercialPct: 5, motivoDescuento: 'Prueba interna' }).ok, false);
igual('2 cuotas solas: sí', alta({ servicios: ['signature'], modalidadTarifa: 'cuotas' }).baseEuros, BASE_OPERATIVA.fraccionado.importeCuota);

console.log(fallos ? `\n${fallos} fallos` : '\nTodo correcto');
process.exit(fallos ? 1 : 0);
