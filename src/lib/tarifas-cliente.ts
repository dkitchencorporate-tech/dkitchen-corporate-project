import 'server-only';
import { CUOTA_MARCA_MENSUAL, tramoDeMarcas, type TramoVolumen } from '@/lib/pricing-config';
import { stripe, type ObjetoStripe } from '@/lib/payments/stripe';

/**
 * Tarifas que dependen de lo que el cliente ya ha comprado (10/12/2026): eventos Experience que se repiten, la 2.ª y
 * la 3.ª marca y la cuota por marca activa. El navegador solo dice qué caso elige; aquí se comprueba con los pagos
 * reales de su correo (P0001). Se ejecuta dentro de la cuenta que cobra: la de DKitchen o la del licenciado.
 * Si Stripe no responde, lanza: nunca se cobra una tarifa rebajada sin comprobarla.
 */

/** La tarifa elegida no corresponde a ese cliente: el mensaje es para él. */
export class TarifaNoValida extends Error {
  constructor(mensaje: string) { super(mensaje); this.name = 'TarifaNoValida'; }
}

const norma = (s: string | undefined) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const VIVA = ['active', 'trialing', 'past_due'];

type Cuota = { suscripcion: string; linea: string; producto: string; centimos: number; marca: string; negocio: string; volumen: TramoVolumen };
interface Historial {
  eventos: { formato: string }[];
  qrActivo: boolean;
  marcas: { marca: string; negocio: string }[];
  cuotas: Cuota[];
}

const serviciosDe = (m: Record<string, string>) => String(m.servicios ?? '').split(',').filter(Boolean);

async function historialDe(email: string): Promise<Historial> {
  const h: Historial = { eventos: [], qrActivo: false, marcas: [], cuotas: [] };
  const clientes = (await stripe('GET', '/customers', { email: email.trim().toLowerCase(), limit: 10 })).data as ObjetoStripe[];
  for (const c of clientes) {
    const [facturas, suscripciones] = await Promise.all([
      stripe('GET', '/invoices', { customer: c.id, status: 'paid', limit: 100 }),
      stripe('GET', '/subscriptions', { customer: c.id, limit: 100 }),
    ]);
    for (const f of facturas.data as ObjetoStripe[]) {
      if (Number(f.amount_paid ?? 0) <= 0 || f.billing_reason === 'subscription_cycle') continue;
      const m = { ...(f.parent?.subscription_details?.metadata ?? {}), ...(f.metadata ?? {}) } as Record<string, string>;
      if (m.producto === 'experience' || (m.producto === 'enlace-admin' && serviciosDe(m).includes('experience'))) h.eventos.push({ formato: m.formato ?? '' });
      if (m.producto === 'marca') h.marcas.push({ marca: m.marca ?? '', negocio: norma(m.restauranteNombre) });
    }
    for (const s of suscripciones.data as ObjetoStripe[]) {
      if (!VIVA.includes(String(s.status))) continue;
      const m = (s.metadata ?? {}) as Record<string, string>;
      const servicios = serviciosDe(m);
      if (['qr-menu', 'qr-upgrade', 'fundador'].includes(m.producto) || (m.producto === 'enlace-admin' && (!servicios.length || servicios.includes('qr')))) h.qrActivo = true;
      const linea = (s.items?.data ?? [])[0] as ObjetoStripe | undefined;
      if (m.producto === 'marca-cuota' && linea) {
        h.cuotas.push({
          suscripcion: String(s.id), linea: String(linea.id), producto: String(linea.price?.product ?? ''), centimos: Number(linea.price?.unit_amount ?? 0),
          marca: m.marca ?? '', negocio: norma(m.restauranteNombre), volumen: (['bajo', 'medio', 'alto'].includes(m.volumen) ? m.volumen : 'bajo') as TramoVolumen,
        });
      }
    }
  }
  return h;
}

const MISMO_LOCAL = 'Escribe el correo y el nombre del local igual que en tu primera compra o pídenos ayuda.';

/** Comprueba que la tarifa elegida es la que le toca a ese cliente. Lanza TarifaNoValida con el motivo. */
export async function comprobarTarifa(d: { producto: string; tarifa: string; email: string; negocio: string; formato?: string; marca?: string }): Promise<void> {
  // El primer evento a precio normal no necesita comprobación.
  if (d.producto === 'experience' && d.tarifa === 'primera') return;
  const h = await historialDe(d.email);

  if (d.producto === 'experience') {
    const n = h.eventos.length;
    if (d.tarifa === 'cliente-qr') {
      if (n > 0) throw new TarifaNoValida('Esta tarifa es solo para el primer evento. Como ya has hecho alguno, elige la de formato nuevo o la de repetir: te salen mejor.');
      if (!h.qrActivo) throw new TarifaNoValida('Esta tarifa es para quien tiene la Carta QR activa y con este correo no la encontramos. Usa el correo de tu Carta QR o elige otra tarifa.');
      return;
    }
    if (n === 0) throw new TarifaNoValida('Esta tarifa es para quien ya ha hecho un evento con nosotros y con este correo no lo encontramos. Usa el correo de aquella compra o elige «Mi primer evento».');
    if (d.tarifa === 'repetir' && d.formato && h.eventos.every((e) => e.formato && e.formato !== d.formato)) {
      throw new TarifaNoValida('Esta tarifa es para repetir un evento que ya hiciste. Si cambias de formato, elige «Otro formato».');
    }
    if (d.tarifa === 'fidelizado' && n <= 2) throw new TarifaNoValida('Esta tarifa empieza cuando ya has hecho más de dos eventos. Elige la de repetir evento o la de formato nuevo.');
    return;
  }

  const local = norma(d.negocio);
  const marcas = h.marcas.filter((m) => m.negocio === local);
  if (d.producto === 'marca') {
    const n = marcas.length;
    if (marcas.some((m) => m.marca === d.marca)) throw new TarifaNoValida('Ese local ya tiene contratada esta marca. Elige otra del catálogo.');
    if (d.tarifa === 'primera' && n > 0) throw new TarifaNoValida(`Ese local ya tiene una marca: elige «${n === 1 ? 'Segunda marca' : 'Tercera o más'}», que te cuesta menos.`);
    if (d.tarifa === 'segunda' && n === 0) throw new TarifaNoValida(`No encontramos una marca anterior en ese local. ${MISMO_LOCAL}`);
    if (d.tarifa === 'segunda' && n > 1) throw new TarifaNoValida('Ese local ya tiene dos marcas o más: elige «Tercera o más», que te cuesta menos.');
    if (d.tarifa === 'tercera' && n < 2) throw new TarifaNoValida(`Esta tarifa empieza en la tercera marca del mismo local. ${MISMO_LOCAL}`);
    return;
  }

  if (d.producto === 'marca-cuota') {
    if (!marcas.some((m) => m.marca === d.marca)) throw new TarifaNoValida(`No encontramos esa marca contratada en ese local. ${MISMO_LOCAL}`);
    const cuotas = h.cuotas.filter((c) => c.negocio === local);
    if (cuotas.some((c) => c.marca === d.marca)) throw new TarifaNoValida('Esa marca ya tiene su cuota activa en ese local.');
    const toca = { '1-2': 'hasta-2', '3-5': 'de-3-a-5', '6+': 'desde-6' }[tramoDeMarcas(cuotas.length + 1)];
    if (d.tarifa !== toca) throw new TarifaNoValida(`Con esta serán ${cuotas.length + 1} ${cuotas.length ? 'marcas activas' : 'marca activa'} en ese local: elige la tarifa que corresponde a ese número.`);
  }
}

/**
 * Al activar una marca más, el local puede pasar a un precio menor por marca (3 o 6 activas): se baja también en las
 * que ya tenía, desde su siguiente cobro y sin prorrateo. Nunca sube una cuota: eso se avisa y se hace a mano.
 */
export async function bajarCuotasDeMarcas(email: string, negocio: string): Promise<number> {
  const cuotas = (await historialDe(email)).cuotas.filter((c) => c.negocio === norma(negocio));
  const tabla = CUOTA_MARCA_MENSUAL.tabla[tramoDeMarcas(cuotas.length)];
  let n = 0;
  for (const c of cuotas) {
    const objetivo = tabla[c.volumen] * 100;
    if (c.centimos <= objetivo) continue;
    await stripe('POST', `/subscriptions/${c.suscripcion}`, {
      items: [{ id: c.linea, price_data: { currency: 'eur', product: c.producto, unit_amount: objetivo, recurring: { interval: 'month' } } }],
      proration_behavior: 'none',
    }, `dk-marca-cuota-${c.suscripcion}-${objetivo}`);
    n++;
  }
  return n;
}
