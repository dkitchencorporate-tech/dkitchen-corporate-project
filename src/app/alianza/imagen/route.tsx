import { imagenOg } from '@/lib/og';

/**
 * Imagen para compartir las propuestas de alianza (0132) por WhatsApp o correo.
 * Texto genérico a propósito: ningún dato de una alianza concreta (el repo es público).
 */
export function GET() {
  return imagenOg('Propuesta de alianza', 'Dark kitchen piloto. Tres marcas. Solo reparto.',
    'Marcas probadas, apps propias, proveedores, operación y cifras en tres escenarios.');
}
