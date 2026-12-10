import { enCuentaDeVendedor, respuestaVendedor } from '@/lib/cuenta-licenciado';
import { vendedorDeLaPeticion, prefijoVendedor } from '@/lib/vendedor-peticion';
import { randomUUID } from 'node:crypto';
import { BASE_OPERATIVA } from '@/lib/pricing-config';
import { NextResponse } from 'next/server';
import { crearCheckoutProductoDirecto } from '@/lib/payments/cobros';
import { PRODUCTOS_PAGO } from '@/lib/productos-pago';
import { MARCAS } from '@/lib/marcas-data';
import { comprobarTarifa, TarifaNoValida } from '@/lib/tarifas-cliente';
import { estadoFundador } from '@/lib/fundador';
import { claveDeLimite, ipDeLaPeticion, limiteSuperado } from '@/lib/limite-frecuencia';
import { comoAprovisionamiento } from '@/lib/db';
import { FORMATOS_EXPERIENCE, validarDatosExperience } from '@/lib/experience-formatos';

/**
 * Checkout de las páginas /pagar/<producto> (29/09/2026). El precio lo pone el
 * servidor desde el catálogo; del navegador solo llegan los datos de contacto.
 * No toca la base: es el webhook de Stripe quien reacciona al pago real.
 */
export const runtime = 'nodejs';

const CORREO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const txt = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

export async function POST(request: Request) {
  try {
    if (await limiteSuperado(claveDeLimite('checkout-directo', ipDeLaPeticion(request)), 6, 10 * 60)) {
      return NextResponse.json({ error: 'Demasiados intentos seguidos. Inténtalo en unos minutos.' }, { status: 429 });
    }
  } catch (e) { console.error('No se pudo comprobar el freno de frecuencia:', e); }

  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 400 }); }
  const p = PRODUCTOS_PAGO[txt(b.producto, 30)];
  const email = txt(b.email, 254), nombre = txt(b.nombre, 80), negocio = txt(b.negocio, 100);
  const telefono = txt(b.telefono, 20).replace(/[^0-9+ ]/g, '');
  if (!p) return NextResponse.json({ error: 'Producto no válido.' }, { status: 400 });
  // Signature Fundador: el precio solo existe con el programa abierto (lo decide la base).
  if (p.id === 'signature-fundador' && !(await estadoFundador())?.abierto) {
    return NextResponse.json({ error: 'Las plazas de fundador están cerradas. Puedes contratar Signature a su precio normal.' }, { status: 409 });
  }
  if (!nombre || !CORREO.test(email) || !negocio || telefono.replace(/\D/g, '').length < 9) {
    return NextResponse.json({ error: 'Revisa tu nombre, negocio, correo y teléfono.' }, { status: 400 });
  }

  // 10/12: tarifa según el caso del cliente y marca elegida. El importe sale del catálogo; si le toca, se comprueba al cobrar.
  const tarifa = p.tarifas ? (b.tarifa ? p.tarifas.find((x) => x.id === txt(b.tarifa, 20)) : p.tarifas[0]) : undefined;
  if (p.tarifas && !tarifa) return NextResponse.json({ error: 'Elige una de las tarifas de la lista.' }, { status: 400 });
  const marca = p.eligeMarca ? MARCAS.find((x) => x.slug === txt(b.marca, 40)) : undefined;
  if (p.eligeMarca && !marca) return NextResponse.json({ error: 'Elige la marca que quieres.' }, { status: 400 });

  // 10/12: la licencia necesita un correo propio. Antes se cobraba y el alta fallaba después; ahora se avisa antes de pagar.
  if (p.contrato === 'licencia') {
    const puerta = await comoAprovisionamiento(async (c) => (await c.query<{ p: string | null }>('SELECT dk.puerta_por_correo($1) AS p', [email])).rows[0]?.p ?? null)
      .catch((e) => { console.error('Licencia: no se pudo comprobar el correo antes de cobrar', e); return null; });
    if (puerta && puerta !== 'agencia') {
      return NextResponse.json({ error: 'Ese correo ya tiene otra cuenta en DKitchen. Tu agencia necesita un correo propio: escribe uno distinto y sigue.' }, { status: 409 });
    }
  }

  const vendedor = await vendedorDeLaPeticion(request);
  let extraExperience: Record<string, string> | undefined;
  if (p.id === 'experience') {
    let expInput = {
      formato: b.formato,
      fecha: b.fecha,
      aforo: b.aforo,
      precioEntrada: b.precioEntrada,
      cocina: b.cocina,
    };
    if (!expInput.formato && typeof b.detalle === 'string' && b.detalle) {
      const [cod, fec, pla] = b.detalle.split(' ');
      const f = FORMATOS_EXPERIENCE.find((x) => x.codigo === cod || x.slug === cod);
      if (f) {
        expInput = {
          formato: f.slug,
          fecha: fec,
          aforo: pla?.endsWith('p') ? parseInt(pla, 10) : Number(pla),
          precioEntrada: Math.round((f.entrada[0] + f.entrada[1]) / 2),
          cocina: typeof b.cocina === 'string' && b.cocina ? b.cocina : 'Mediterránea',
        };
      }
    }
    const valExp = validarDatosExperience(expInput);
    if (!valExp.ok) {
      return NextResponse.json({ error: valExp.error }, { status: 400 });
    }
    const exp = valExp.datos;
    extraExperience = {
      formato: exp.formato.slug,
      formato_nombre: exp.formato.nombre,
      fecha_evento: exp.fecha,
      aforo: String(exp.aforo),
      precio_entrada: String(exp.precioEntrada),
      cocina: exp.cocina,
      taquilla_estimada: String(exp.aforo * exp.precioEntrada),
    };
  }

  const extra: Record<string, string> = {
    ...(extraExperience ?? {}),
    ...(tarifa ? { tarifa: tarifa.id } : {}),
    ...(marca ? { marca: marca.slug, marca_nombre: marca.nombre, ...(p.mensual ? { volumen: 'bajo' } : {}) } : {}),
    ...(vendedor ? { vendedor, vendedor_origen: 'enlace' } : {}),
  };

  try {
    // 0136: con el código de un licenciado con su cobro conectado, se cobra en SU cuenta (la licencia, nunca).
    const { url } = await enCuentaDeVendedor(p.contrato === 'licencia' ? null : vendedor, async () => {
      if (tarifa) await comprobarTarifa({ producto: p.id, tarifa: tarifa.id, email, negocio, formato: extraExperience?.formato, marca: marca?.slug });
      return crearCheckoutProductoDirecto({
        id: p.id, metadataPago: p.metadataPago, titulo: [p.nombre, marca?.nombre, tarifa?.factura].filter(Boolean).join(' · '), precio: tarifa?.precio ?? p.precio, email,
      variante: tarifa ? [tarifa.id, marca?.slug].filter(Boolean).join('-') : undefined, nombreContacto: nombre,
      restauranteNombre: negocio, telefono, detalle: txt(b.detalle, 60).replace(/[^a-z0-9 áéíóúñ-]/gi, ''),
      origen: new URL(request.url).origin,
      fraccionado: p.id === 'signature' && b.fraccionado === true && BASE_OPERATIVA.fraccionable
        ? { cuotas: BASE_OPERATIVA.fraccionado.cuotas, importeCuota: BASE_OPERATIVA.fraccionado.importeCuota, dias: BASE_OPERATIVA.fraccionado.diasEntreCuotas, ref: randomUUID() }
        : undefined,
      extra,
      ivaIncluido: p.ivaIncluido, mensual: p.mensual,
      });
    });
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof TarifaNoValida) return NextResponse.json({ error: e.message }, { status: 409 });
    const bloqueo = respuestaVendedor(e); if (bloqueo) return bloqueo;
    console.error(`Error creando el checkout directo (${p.id}):`, e);
    return NextResponse.json({ error: 'No se pudo abrir el pago. Inténtalo de nuevo en un momento.' }, { status: 500 });
  }
}
