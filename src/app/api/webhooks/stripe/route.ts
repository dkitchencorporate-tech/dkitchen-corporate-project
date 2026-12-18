import { comoAprovisionamiento } from '@/lib/db';
import { after, NextResponse } from 'next/server';
import { cobroDocumentado, enlaceContrato, pdfsDeCobro } from '@/lib/documentos-cliente';
import { contratosDeCobro, contratoDe } from '@/lib/contratos';
import {
  aprovisionarClienteQr,
  avisarAltaQr, avisarClienteAltaPendiente,
  esClienteExistente,
  registrarPagoRecuperado,
  registrarPagoFallido,
} from '@/lib/payments/aprovisionar';
import { enviarCorreoInterno, enviarCorreoCliente, escaparHtml, filasCorreo } from '@/lib/email';
import { PRODUCTOS_PAGO, PRODUCTOS_WEBHOOK_GENERICO } from '@/lib/productos-pago';
import { bajarCuotasDeMarcas } from '@/lib/tarifas-cliente';
import { crearPedidoNivelB } from '@/lib/pedidos-nivel-b';
import { dispararTuberiaPostPago } from '@/lib/tuberia-nivel-b';
import { BASE_OPERATIVA, FUNDADOR, esPlanQr, nombrePlan } from '@/lib/pricing-config';
import { enCuenta, firmaWebhookValida, stripe, type ObjetoStripe } from '@/lib/payments/stripe';
import { pasarSignatureAMantenimiento } from '@/lib/payments/cobros';
import { avisarCobroFallido } from '@/lib/avisos-impago';
import { crearProyecto, type AltaProyecto } from '@/lib/proyectos';
import { darAccesoExperience } from '@/lib/acceso-experience';
import { darAccesoLicencia, enviarBienvenidaLicencia } from '@/lib/acceso-licencia';
import { enviarEnlaceDeContrasena } from '@/lib/neon-auth';
import { registrarDesconexion, registrarEstadoCuenta, registrarEventoCobro } from '@/lib/vigilancia-licencias';
import { enviarBienvenidaQr } from '@/lib/bienvenida';

export const runtime = 'nodejs';

/**
 * Webhook de Stripe (08/10/2026, único proveedor de pago). Eventos:
 * - invoice.paid: alta (primera factura) o renovación de cada producto.
 * - setup_intent.succeeded: alta sin cobro hoy (solo se guarda la tarjeta).
 * - invoice.payment_failed: abre el ciclo de gracia propio (0012).
 * - customer.subscription.deleted, charge.refunded, charge.dispute.created:
 *   aviso interno (H6).
 * Idempotencia: el alta de QR por id de evento (stripe_eventos_procesados);
 * el resto de funciones de la base, por id de factura.
 * Un 500 hace que Stripe reintente; solo se devuelve cuando reintentar sirve.
 */

interface Contexto {
  idEvento: string;
  /** Id del cobro (factura in_… o SetupIntent seti_…): referencia de pago en la base. */
  idPago: string;
  cliente: string;
  suscripcion: string | null;
  meta: Record<string, string>;
  /** Importe cobrado hoy, con IVA, en céntimos. */
  importe: number;
  origen: string;
}

const ok = (extra: Record<string, unknown> = {}) => NextResponse.json({ recibido: true, ...extra });
const fallo = (motivo: string) => NextResponse.json({ error: motivo }, { status: 500 });
const euros = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

/** Datos comunes del proyecto (0060) que deja cada alta pagada. */
const altaProyecto = (ctx: Contexto, extra: Partial<AltaProyecto> = {}): AltaProyecto => ({
  email: ctx.meta.email, nombre: ctx.meta.nombreContacto, telefono: ctx.meta.telefono, negocio: ctx.meta.restauranteNombre,
  referencia: ctx.idPago, importe: ctx.importe, stripe_cliente: ctx.cliente || null, stripe_factura: ctx.idPago.startsWith('in_') ? ctx.idPago : null,
  stripe_suscripcion: ctx.suscripcion, comercial: ctx.meta.vendedor || null, texto: `Pago de ${euros(ctx.importe)} (Stripe ${ctx.idPago})`, ...extra,
});

export async function POST(request: Request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secreto) {
    console.error('Falta STRIPE_WEBHOOK_SECRET.');
    return NextResponse.json({ error: 'No configurado' }, { status: 500 });
  }
  const cuerpo = await request.text();
  // 0136: los cobros en la cuenta de cada licenciado llegan por el endpoint de Connect, con su propio secreto.
  const secretoConnect = process.env.STRIPE_WEBHOOK_SECRET_CONNECT;
  const firma = request.headers.get('stripe-signature');
  if (!firmaWebhookValida(cuerpo, firma, secreto) && !(secretoConnect && firmaWebhookValida(cuerpo, firma, secretoConnect))) {
    console.error('Firma de webhook de Stripe inválida.');
    return NextResponse.json({ error: 'Firma inválida' }, { status: 400 });
  }
  let evento: ObjetoStripe;
  try { evento = JSON.parse(cuerpo); } catch { return NextResponse.json({ error: 'Cuerpo inválido' }, { status: 400 }); }

  const o = evento.data?.object as ObjetoStripe;
  // 0136: evento de la cuenta de un licenciado (cargo directo). Su Stripe es suyo: solo se atiende lo que
  // sale de nuestros cobros (metadata «producto»); el resto de su negocio no nos incumbe.
  const cuenta = typeof evento.account === 'string' && evento.account.startsWith('acct_') ? evento.account : null;
  if (cuenta) {
    // Solo cuentas de licenciados (las de Experience de cada local tienen su propio flujo, lib/entradas).
    const esLicencia = await comoAprovisionamiento(async (c) => (await c.query<{ s: boolean }>('SELECT dk.es_cuenta_licencia($1) AS s', [cuenta])).rows[0]?.s === true)
      .catch((e) => { console.error('Licencia: no se pudo comprobar la cuenta del evento', e); return null; });
    if (esLicencia === null) return NextResponse.json({ error: 'Base no disponible' }, { status: 500 });
    if (!esLicencia) return NextResponse.json({ recibido: true, ignorado: 'cuenta que no es de un licenciado' });
    // 0142: desconectó su Stripe de la Plataforma → licencia suspendida, incidencia grave y avisos (sus clientes siguen).
    if (evento.type === 'account.application.deauthorized') {
      await registrarDesconexion(cuenta, 'aviso de Stripe').catch((e) => console.error('Vigilancia: no se pudo registrar la desconexión', e));
      return NextResponse.json({ recibido: true });
    }
    // Stripe le habilita o le para los cobros: «cobro listo» sigue a charges_enabled (0142: si se la para, incidencia).
    if (evento.type === 'account.updated') {
      const antes = evento.data?.previous_attributes?.charges_enabled === true ? true : null;
      await registrarEstadoCuenta(cuenta, o?.charges_enabled === true && o?.details_submitted === true, antes)
        .catch((e) => console.error('Licencia: no se pudo anotar el estado de cobro', e));
      return NextResponse.json({ recibido: true });
    }
    // 0142: una disputa en su cuenta se anota siempre (el contrato le obliga a avisar); una devolución, si el cobro es nuestro.
    if (evento.type === 'charge.dispute.created') {
      await registrarEventoCobro(cuenta, 'disputa', String(o.id), null, Number(o.amount ?? 0)).catch((e) => console.error('Vigilancia: disputa no anotada', e));
    }
    if (evento.type === 'charge.refunded') {
      const factura = typeof o.invoice === 'string' ? o.invoice : null;
      const nuestro = !!o.metadata?.producto || (!!factura && await comoAprovisionamiento(async (c) =>
        (await c.query<{ v: boolean }>('SELECT dk.licencia_emitido_valido($1, $2) AS v', [cuenta, [factura]])).rows[0]?.v === true).catch(() => false));
      if (nuestro) await registrarEventoCobro(cuenta, 'devuelto', String(o.id), String(o.billing_details?.name ?? o.receipt_email ?? ''), Number(o.amount_refunded ?? 0))
        .catch((e) => console.error('Vigilancia: devolución no anotada', e));
    }
    const m = { ...(o?.metadata ?? {}), ...(o?.parent?.subscription_details?.metadata ?? {}) } as Record<string, string>;
    if (!m.producto && !o?.metadata?.suscripcion) return NextResponse.json({ recibido: true, ignorado: 'cobro ajeno del licenciado' });
    // Control al momento (0136, P0001): solo valen los cobros que creó la Plataforma en su cuenta.
    const ids = o?.object === 'invoice' ? [o.id, o.parent?.subscription_details?.subscription]
      : o?.object === 'subscription' ? [o.id]
      : o?.object === 'setup_intent' ? [o.metadata?.suscripcion] : null;
    if (ids) {
      const lista = ids.filter((x): x is string => typeof x === 'string' && /^(in|sub)_/.test(x));
      const valido = lista.length > 0 && await comoAprovisionamiento(async (c) => (await c.query<{ v: boolean }>('SELECT dk.licencia_emitido_valido($1, $2) AS v', [cuenta, lista])).rows[0]?.v === true)
        .catch((e) => { console.error('Licencia: no se pudo comprobar el cobro', e); return null; });
      if (valido === null) return NextResponse.json({ error: 'Base no disponible' }, { status: 500 });
      if (!valido) {
        if (evento.type === 'invoice.paid') {
          await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_cobro_no_emitido($1, $2, $3, $4)',
            [cuenta, String(o.id), String(o.customer_name ?? o.customer_email ?? ''), Number(o.amount_paid ?? 0)])).catch(() => {});
          await enviarCorreoInterno(`LICENCIADO: cobro NO emitido por la Plataforma (${cuenta})`,
            `<p>En la cuenta ${escaparHtml(cuenta)} se ha pagado la factura ${escaparHtml(String(o.number ?? o.id))} con metadata de producto «${escaparHtml(m.producto ?? '')}», pero no la creó la Plataforma. No se ha dado ningún alta. Revísalo en Central → Licenciados.</p>`).catch(() => {});
        }
        return NextResponse.json({ recibido: true, ignorado: 'cobro no emitido por la Plataforma' });
      }
    }
    // 0142: quién paga y quién no (solo cobros de la Plataforma, ya validados arriba).
    const clienteEv = String(o.customer_name ?? o.customer_email ?? o.customer ?? '');
    if (evento.type === 'invoice.paid' && Number(o.amount_paid ?? 0) > 0 && m.producto !== 'prueba-cobro') {
      await registrarEventoCobro(cuenta, 'pagado', String(o.id), clienteEv, Number(o.amount_paid)).catch((e) => console.error('Vigilancia: pago no anotado', e));
    } else if (evento.type === 'invoice.payment_failed') {
      await registrarEventoCobro(cuenta, 'fallido', String(o.id), clienteEv, Number(o.amount_due ?? 0)).catch((e) => console.error('Vigilancia: impago no anotado', e));
    } else if (evento.type === 'customer.subscription.deleted') {
      await registrarEventoCobro(cuenta, 'cancelada', String(o.id), clienteEv, null).catch((e) => console.error('Vigilancia: cancelación no anotada', e));
    }
    if (evento.type === 'invoice.paid' && Number(o.amount_paid ?? 0) > 0) {
      const total = Number(o.total ?? 0);
      const sinIva = Number(o.total_excluding_tax ?? o.subtotal_excluding_tax ?? o.subtotal ?? 0);
      const base = total > 0 ? Math.round(sinIva * Math.min(1, Number(o.amount_paid) / total)) : 0;
      await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_cobro_anotar($1, $2, $3, $4, $5, $6)',
        [cuenta, String(o.id), m.producto ?? '', String(o.customer_name ?? o.customer_email ?? ''), base, Number(o.amount_paid)]))
        .catch((e) => console.error('Licencia: no se pudo anotar el cobro al momento', e));
    }
    // Prueba de cobro de 1 € del licenciado (desde su Central): no es un alta.
    if (m.producto === 'prueba-cobro') {
      if (evento.type === 'invoice.paid') {
        await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_prueba_ok($1, $2)', [cuenta, String(o.id)]))
          .catch((e) => console.error('Licencia: no se pudo anotar la prueba de cobro', e));
        await enviarCorreoInterno(`LICENCIADO: prueba de cobro de 1 € correcta (${cuenta})`,
          `<p>La prueba de cobro ha entrado en la cuenta Stripe del licenciado (${escaparHtml(cuenta)}), factura ${escaparHtml(String(o.number ?? o.id))}. Su pasarela funciona.</p>`).catch(() => {});
      }
      return NextResponse.json({ recibido: true, prueba: true });
    }
  } else if ((evento.type === 'invoice.paid' || evento.type === 'invoice.payment_failed') && o?.metadata?.producto === 'tarifa-uso') {
    // Factura de la tarifa de uso al licenciado (cuenta de DKitchen): solo se anota.
    await comoAprovisionamiento((c) => c.query('SELECT dk.liquidacion_por_factura($1, $2)', [String(o.id), evento.type === 'invoice.paid' ? 'pagada' : 'impagada']))
      .catch((e) => console.error('Tarifa de uso: no se pudo anotar la factura', e));
    if (evento.type === 'invoice.payment_failed') {
      await enviarCorreoInterno(`TARIFA DE USO IMPAGADA: ${o.customer_email ?? o.customer}`, `<p>No se ha podido cobrar la factura ${escaparHtml(String(o.number ?? o.id))} de la tarifa de uso (${o.metadata?.periodo ?? ''}). Stripe reintentará; revisa en Central.</p>`).catch(() => {});
    }
    await anotarParaElMando(evento, o, NextResponse.json({ recibido: true }));
    return NextResponse.json({ recibido: true });
  }
  const respuesta = await enCuenta(cuenta, () => procesar(evento, o, new URL(request.url).origin));
  if (cuenta) {
    // El local queda ligado a la cuenta del licenciado: su Admin (cambios de plan, portal, bajas) opera allí.
    if (o?.customer) await comoAprovisionamiento((c) => c.query('SELECT dk.restaurante_marcar_cuenta($1, $2)', [String(o.customer), cuenta]))
      .catch((e) => console.error('Licencia: no se pudo ligar el local a la cuenta del licenciado', e));
  } else {
    // Los cobros de los licenciados no son ingresos de DKitchen: no van al Admin de mando.
    await anotarParaElMando(evento, o, respuesta);
  }
  // 01/11 (Alex): factura y contrato al cliente en CADA cobro, sea cual sea el producto (después de responder).
  if (evento.type === 'invoice.paid' && respuesta.status < 300) after(() => enCuenta(cuenta, () => enviarDocumentos(o)));
  return respuesta;
}

/**
 * «Tu factura y tu contrato» (01/11/2026): un solo correo nuestro por cobro pagado, con el PDF de la
 * factura de Stripe y, en la primera compra (no en las renovaciones), el enlace a sus contratos ya
 * rellenados. Idempotente por factura (dk.marcar_correo_stripe). Nunca lanza.
 */
async function enviarDocumentos(o: ObjetoStripe): Promise<void> {
  try {
    const email = String(o.customer_email ?? '');
    if (!email.includes('@') || Number(o.amount_paid ?? 0) <= 0) return;
    if (!(await marcarCorreoEnviado(`documentos:${o.id}`))) return;
    const renovacion = o.billing_reason === 'subscription_cycle';
    const meta = { ...(o.parent?.subscription_details?.metadata ?? {}), ...(o.metadata ?? {}) } as Record<string, string>;
    const nombres = renovacion ? [] : contratosDeCobro(meta).map((id) => contratoDe(id).titulo);
    const total = (Number(o.amount_paid) / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
    const pdf = o.invoice_pdf ? `<p><a href="${escaparHtml(String(o.invoice_pdf))}">Descargar la factura ${escaparHtml(String(o.number ?? ''))} (PDF)</a></p>` : '';
    // 10/12: copia fija de cada contrato en PDF, para el cliente y para el buzón interno; y el saludo, a la persona.
    const cobro = nombres.length ? await cobroDocumentado(String(o.id)) : null;
    const adjuntos = cobro ? await pdfsDeCobro(cobro) : [];
    const esLicencia = /^(licencia(-pro)?|tarifa-uso)$/.test(String(meta.producto ?? ''));
    const donde = esLicencia ? 'en Mi Agencia → Cobro, en «Tu contrato y tus facturas»' : 'en tu Admin, en «Mis documentos»';
    const saludo = String(meta.nombreContacto || o.customer_name || '').trim();
    const cuerpo = `<p>Hola${saludo ? ' ' + escaparHtml(saludo) : ''}:</p>
<p>Hemos recibido tu pago de <strong>${total}</strong> (IVA incluido). Aquí tienes tu factura${nombres.length ? ' y tu contrato' : ''}.</p>
${pdf}
${nombres.length ? `<p>Tu contrato (${nombres.map((n) => escaparHtml(n)).join(', ')}) ya lleva tus datos y la fecha, la IP y la versión que aceptaste al pagar.${adjuntos.length ? ' Va adjunto en PDF: es tu copia firmada, guárdala.' : ' Guárdalo.'} También lo tienes siempre ${donde}.</p>` : `<p>Tus facturas y contratos están siempre ${donde}.</p>`}
<p>Un saludo,<br>El equipo de DKitchen</p>`;
    await enviarCorreoCliente(email, renovacion ? 'Tu factura de DKitchen' : 'Tu factura y tu contrato · DKitchen', cuerpo, {
      titulo: renovacion ? 'Tu factura' : 'Tu factura y tu contrato',
      boton: nombres.length ? { texto: 'Ver mi contrato', url: enlaceContrato(String(o.id)) } : undefined,
      adjuntos: adjuntos.length ? adjuntos : undefined,
    });
    if (adjuntos.length) {
      await enviarCorreoInterno(`Contrato firmado: ${saludo || email} · ${total}`,
        `<p>Copia fija de lo aceptado al pagar. Guárdala: es la prueba del texto exacto.</p>${filasCorreo([['Cliente', saludo], ['Correo', email], ['Factura', String(o.number ?? o.id)], ['Contratos', nombres.join(', ')]])}`,
        { adjuntos }).catch((e) => console.error('Documentos: copia interna no enviada', e));
    }
  } catch (e) {
    console.error(`Documentos: no se pudo enviar la factura y el contrato de ${o?.id}`, e);
  }
}

/**
 * Panel de mando y parte diario (0056): deja constancia de cobros, impagos,
 * bajas, reembolsos, disputas y errores de este webhook. Idempotente por
 * referencia y nunca cambia la respuesta a Stripe.
 */
async function anotarParaElMando(evento: ObjetoStripe, o: ObjetoStripe, respuesta: NextResponse) {
  let fila: [tipo: string, importe: number, referencia: string, detalle: string] | null = null;
  if (respuesta.status >= 500) {
    const motivo = await respuesta.clone().json().then((j) => String(j.error ?? ''), () => '');
    fila = ['error_webhook', 0, String(evento.id), `${evento.type}: ${motivo}`];
  } else if (evento.type === 'invoice.paid' && Number(o.amount_paid ?? 0) > 0) {
    const renueva = o.billing_reason === 'subscription_cycle' || o.billing_reason === 'subscription_update';
    fila = [renueva ? 'renovacion' : 'alta', Number(o.amount_paid), String(o.id), String(o.billing_reason ?? '')];
  } else if (evento.type === 'setup_intent.succeeded' && String(o.metadata?.suscripcion ?? '').startsWith('sub_')) {
    fila = ['alta', 0, String(o.id), 'alta sin cobro hoy'];
  } else if (evento.type === 'invoice.payment_failed') {
    fila = ['fallido', Number(o.amount_due ?? 0), String(o.id), String(o.billing_reason ?? '')];
  } else if (evento.type === 'customer.subscription.deleted' && !o.metadata?.sustituida_por) {
    fila = ['baja', 0, String(o.id), String(o.cancellation_details?.reason ?? '')];
  } else if (evento.type === 'charge.refunded') {
    fila = ['reembolso', Number(o.amount_refunded ?? o.amount ?? 0), String(o.id), ''];
  } else if (evento.type === 'charge.dispute.created') {
    fila = ['disputa', Number(o.amount ?? 0), String(o.id), String(o.reason ?? '')];
  }
  if (!fila) return;
  await comoAprovisionamiento((c) => c.query('SELECT dk.cobro_anotar($1, $2, $3, $4, $5)', [String(o.customer ?? ''), ...fila]))
    .catch((e) => console.error('Mando: no se pudo anotar el evento de Stripe', e));
}

async function procesar(evento: ObjetoStripe, o: ObjetoStripe, origen: string): Promise<NextResponse> {
  switch (evento.type) {
    case 'invoice.paid': {
      const subDet = o.parent?.subscription_details as ObjetoStripe | undefined;
      const ctx: Contexto = {
        idEvento: evento.id, idPago: o.id, cliente: String(o.customer ?? ''),
        suscripcion: subDet?.subscription ? String(subDet.subscription) : null,
        meta: { ...(o.metadata ?? {}), ...(subDet?.metadata ?? {}) },
        importe: Number(o.amount_paid ?? 0), origen,
      };
      // 0 € al crear (prueba sin cobro hoy): el alta llega con setup_intent.succeeded.
      // Excepción: cliente de PRUEBA de dirección (cupón del 100 %, metadata puesta solo por el servidor).
      if (o.billing_reason === 'subscription_create' && ctx.importe === 0 && ctx.meta.dk_prueba !== '1') return ok({ ignorado: 'factura de 0 €' });
      if (o.billing_reason === 'subscription_cycle' || o.billing_reason === 'subscription_update') return renovacion(ctx);
      return alta(ctx);
    }
    case 'setup_intent.succeeded': {
      const sub = String(o.metadata?.suscripcion ?? '');
      if (!sub.startsWith('sub_')) return ok();
      try {
        const s = await stripe('POST', `/subscriptions/${sub}`, { default_payment_method: o.payment_method });
        return alta({ idEvento: evento.id, idPago: o.id, cliente: String(s.customer), suscripcion: sub, meta: s.metadata ?? {}, importe: 0, origen });
      } catch (e) {
        console.error(`No se pudo fijar la tarjeta de ${sub}:`, e);
        return fallo('Fallo fijando la tarjeta');
      }
    }
    case 'invoice.payment_failed': {
      if (o.billing_reason === 'subscription_cycle' && o.customer) {
        // La cuota de una marca no toca el acceso a la Carta QR que el mismo cliente pueda tener (10/12).
        const prodFallido = ({ ...(o.parent?.subscription_details?.metadata ?? {}), ...(o.metadata ?? {}) } as Record<string, string>).producto;
        // Cuota de Néstor (18/12): no abre gracia ni toca ningún local; su panel enseña el retraso.
        const esMarca = prodFallido === 'marca-cuota' || prodFallido === 'cuota-nestor';
        if (!esMarca) await registrarPagoFallido(String(o.customer)).catch((e) => console.error('Gracia: no se pudo registrar el impago', e));
        await enviarCorreoInterno(`COBRO FALLIDO: ${o.customer_name ?? o.customer_email ?? o.customer}`,
          `<p>Stripe no ha podido cobrar una renovación. Se abre el periodo de gracia (0012) y Stripe reintentará según su configuración.</p>${filasCorreo([
            ['Cliente', o.customer_name], ['Correo', o.customer_email], ['Importe', euros(Number(o.amount_due ?? 0))], ['Factura', o.id]])}`).catch(() => {});
        // H16: el cliente también se entera (antes solo el aviso interno).
        await avisarCobroFallido({ email: o.customer_email, nombre: o.customer_name, importe: euros(Number(o.amount_due ?? 0)), urlFactura: o.hosted_invoice_url });
      }
      return ok();
    }
    case 'customer.subscription.deleted': {
      // Sustituida al aplicar un código promocional en /pago: no es una baja.
      if (o.metadata?.sustituida_por) return ok({ ignorado: 'sustituida' });
      // 0135: fin de la licencia Pro (cancelación o impago agotado): se cierra el acceso del licenciado.
      if (o.metadata?.producto === 'licencia-pro') {
        await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_baja($1, $2, $3)', [String(o.customer ?? ''), String(o.id), 'cancelada']))
          .catch((e) => console.error('Licencia: baja no anotada', e));
      }
      // 0061: si el local tenía la baja programada (panel o Central), hoy se ejecuta: carta fuera,
      // panel cerrado y arranca el borrado a 60 días. Sin baja programada solo se avisa (decide karc0).
      // (La cuota de una marca no decide sobre la Carta QR del mismo cliente: 10/12.)
      let suspendidos: { nombre: string }[] = [];
      try {
        if (o.metadata?.producto !== 'marca-cuota') suspendidos = (await comoAprovisionamiento((c) => c.query<{ nombre: string }>('SELECT * FROM dk.baja_por_stripe($1)', [String(o.customer ?? '')]))).rows;
      } catch (e) {
        console.error('Baja: no se pudo suspender el local', e);
        return fallo('No se pudo ejecutar la baja');
      }
      await enviarCorreoInterno(`SUSCRIPCIÓN TERMINADA en Stripe: ${o.metadata?.restauranteNombre ?? o.metadata?.concepto ?? o.id}`,
        `<p>La suscripción ya no está activa (baja al final del periodo, prueba sin tarjeta o impago agotado).</p>${suspendidos.length
          ? `<p><strong>Baja ejecutada:</strong> ${suspendidos.map((s) => escaparHtml(s.nombre)).join(', ')} pasa a suspendido (carta fuera; se borra a los 60 días).</p>`
          : '<p>No había una baja programada para este cliente: si debe darse de baja, hazlo desde su ficha en Central.</p>'}${filasCorreo([
          ['Concepto', o.metadata?.concepto], ['Restaurante', o.metadata?.restauranteNombre], ['Correo', o.metadata?.email], ['Suscripción', o.id], ['Motivo', o.cancellation_details?.reason]])}`).catch(() => {});
      return ok();
    }
    case 'charge.refunded':
    case 'charge.dispute.created': {
      const disputa = evento.type === 'charge.dispute.created';
      // 0135: reembolso TOTAL de un licenciado (garantía de 15 días): se cierra su acceso. Sin licencia, no hace nada.
      let licBaja = false;
      if (!disputa && o.refunded === true && o.customer) {
        licBaja = Boolean((await comoAprovisionamiento((c) => c.query<{ id: string | null }>('SELECT dk.licencia_baja($1, $2, $3) AS id', [String(o.customer), '', 'reembolsada']))
          .catch((e) => { console.error('Licencia: baja por reembolso no anotada', e); return null; }))?.rows[0]?.id);
      }
      await enviarCorreoInterno(`${disputa ? 'DISPUTA ABIERTA (contracargo)' : 'REEMBOLSO'} en Stripe: ${euros(Number(o.amount ?? 0))}`,
        `<p>${disputa ? 'Un cliente ha abierto una disputa con su banco. Responde con pruebas desde el panel de Stripe antes de la fecha límite.' : (licBaja ? 'Se ha devuelto un cobro de una licencia: el acceso del licenciado ya está cerrado.' : 'Se ha devuelto un cobro. Si corresponde, suspende el servicio en Central.')}</p>${filasCorreo([
          ['Importe', euros(Number(o.amount ?? 0))], ['Cargo', disputa ? o.charge : o.id], ['Motivo', o.reason], ['Correo', o.billing_details?.email ?? o.receipt_email]])}`).catch(() => {});
      return ok();
    }
    default:
      return ok();
  }
}

// ─────────────────────────────────────────────────────────────
// Renovaciones
// ─────────────────────────────────────────────────────────────

async function renovacion(ctx: Contexto) {
  const { meta } = ctx;
  if (meta.producto === 'nucleo-operativo' && meta.fase === 'cuotas' && ctx.suscripcion) {
    try {
      await pasarSignatureAMantenimiento(ctx.suscripcion);
    } catch (e) {
      console.error('Signature: no se pudo pasar a mantenimiento', e);
      return fallo('Fallo pasando a mantenimiento');
    }
    await enviarCorreoInterno(`CUOTA COBRADA · DKitchen Signature · ${meta.nombreContacto || meta.email}`,
      `<p>Stripe ha cobrado la última cuota de la entrada (${BASE_OPERATIVA.fraccionado.importeCuota} € + IVA). La suscripción pasa sola al mantenimiento de ${BASE_OPERATIVA.mantenimiento.mensual} €/mes desde el mes ${BASE_OPERATIVA.mantenimiento.empiezaEnMes}.</p>${filasCorreo([['Correo', meta.email], ['Factura', ctx.idPago]])}`).catch(() => {});
    return ok({ renovacion: true });
  }
  if (meta.producto === 'marca-cuota') return ok({ renovacion: true });
  // Cualquier renovación cobrada cierra un ciclo de gracia abierto (0012).
  await registrarPagoRecuperado(ctx.cliente).catch((e) => console.error('Gracia: no se pudo cerrar el ciclo', e));
  return ok({ renovacion: true });
}

// ─────────────────────────────────────────────────────────────
// Altas (primer cobro de cada producto)
// ─────────────────────────────────────────────────────────────

/**
 * Idempotencia de correos en el webhook (P0.2): evita que un reintento de Stripe
 * envíe correos duplicados al cliente. Utiliza dk.marcar_correo_stripe.
 */
async function marcarCorreoEnviado(clave: string): Promise<boolean> {
  try {
    return await comoAprovisionamiento(async (c) => {
      const res = await c.query<{ ok: boolean }>('SELECT dk.marcar_correo_stripe($1) AS ok', [clave]);
      return res.rows[0]?.ok === true;
    });
  } catch (e) {
    console.warn('marcarCorreoEnviado: comprobación omitida (migración 0109 pendiente):', e);
    return true;
  }
}

async function alta(ctx: Contexto) {
  const { meta } = ctx;

  // Pagos desde /pagar/<producto>: se anota en el embudo (0032) y el cliente
  // recibe su confirmación. Nunca bloquea el alta del producto.
  const productoDirecto = meta.embudo ? PRODUCTOS_PAGO[meta.embudo] : undefined;
  if (productoDirecto) {
    await comoAprovisionamiento((c) => c.query('SELECT dk.embudo_pagado($1)', [productoDirecto.id])).catch((e) => console.error('Embudo: no se pudo anotar el pago', e));
    if (productoDirecto.metadataPago !== 'nucleo-operativo' && meta.email) {
      const claveCorreo = `confirmacion:${ctx.idEvento}`;
      const debeEnviar = await marcarCorreoEnviado(claveCorreo);
      if (debeEnviar) {
        let detalleEvento = '';
        if (meta.producto === 'experience' && meta.formato_nombre) {
          detalleEvento = `<div style="margin:16px 0;padding:16px;background:#FAF6F0;border:1px solid #E5DCD0;border-radius:12px;">
            <p style="margin:0 0 8px;font-weight:600;color:#5A0F1F;">Resumen del evento contratado:</p>
            <ul style="margin:0;padding-left:20px;color:#333;">
              <li><strong>Formato:</strong> ${escaparHtml(meta.formato_nombre)}</li>
              ${meta.fecha_evento ? `<li><strong>Fecha deseada:</strong> ${escaparHtml(meta.fecha_evento)}</li>` : ''}
              ${meta.aforo ? `<li><strong>Aforo previsto:</strong> ${escaparHtml(meta.aforo)} personas</li>` : ''}
              ${meta.cocina ? `<li><strong>Cocina:</strong> ${escaparHtml(meta.cocina)}</li>` : ''}
              ${meta.precio_entrada ? `<li><strong>Precio estimado entrada:</strong> ${escaparHtml(meta.precio_entrada)} €</li>` : ''}
              ${meta.taquilla_estimada ? `<li><strong>Taquilla estimada:</strong> ${escaparHtml(meta.taquilla_estimada)} € (la recaudas tú al 100%)</li>` : ''}
            </ul>
          </div>`;
        }
        if (meta.marca_nombre) detalleEvento = `<p><strong>Marca:</strong> ${escaparHtml(meta.marca_nombre)} · <strong>Local:</strong> ${escaparHtml(meta.restauranteNombre ?? '')}</p>`;
        await enviarCorreoCliente(meta.email, `Pago confirmado · ${productoDirecto.nombre}${meta.marca_nombre ? ` · ${meta.marca_nombre}` : ''}`,
          `<p>Hola ${escaparHtml(meta.nombreContacto)},</p>
           <p>Hemos recibido tu pago de <strong>${euros(ctx.importe)}</strong> (IVA incluido) por <strong>${escaparHtml(productoDirecto.nombre)}</strong>. Te enviamos tu factura y tu contrato en un correo aparte. Gracias por confiar en DKitchen.</p>
           ${detalleEvento}
           <p><strong>Qué pasa ahora:</strong></p>
           <ul>${productoDirecto.despues.map(([c, t]) => `<li><strong>${escaparHtml(c)}:</strong> ${escaparHtml(t)}</li>`).join('')}</ul>
           <p>Si tienes cualquier duda, responde a este correo.</p><p>Un saludo,<br>El equipo de DKitchen</p>`).catch((e) => console.error('Pago directo: confirmación no enviada', e));
      } else {
        console.info(`Webhook Stripe: confirmación al cliente omitida (evento ${ctx.idEvento} ya procesado).`);
      }
    }
  }

  if (PRODUCTOS_WEBHOOK_GENERICO.includes(String(meta.producto))) {
    if (meta.producto === 'experience' && meta.email) {
      const datosExp = meta.formato ? {
        formato: meta.formato,
        formato_nombre: meta.formato_nombre || meta.formato,
        fecha: meta.fecha_evento || null,
        aforo: meta.aforo ? Number(meta.aforo) : null,
        precio_entrada: meta.precio_entrada ? Number(meta.precio_entrada) : null,
        cocina: meta.cocina || null,
        taquilla_estimada: meta.taquilla_estimada ? Number(meta.taquilla_estimada) : null,
      } : undefined;

      await crearProyecto('experience', 'pago', altaProyecto(ctx, {
        datos: datosExp,
        texto: meta.fecha_evento
          ? `Pago de ${euros(ctx.importe)} · ${meta.formato_nombre || 'Experience'} · ${meta.fecha_evento} (${meta.aforo ?? '?'} pax)`
          : `Pago de ${euros(ctx.importe)} (Stripe ${ctx.idPago})`,
      }));
      // 0088: cuenta + acceso a su zona de Experience (/mi-experience) con el briefing y la llamada
      await darAccesoExperience(meta.email, meta.nombreContacto);
    }
    // 10/12: marca pagada → proyecto en Central; cuota de marca → si con ella baja el precio por marca, baja en todas.
    if (meta.producto === 'marca' && meta.email) {
      await crearProyecto('dark_kitchen', 'pago', altaProyecto(ctx, {
        datos: { marca: meta.marca ?? '', marca_nombre: meta.marca_nombre ?? '', tarifa: meta.tarifa ?? '' },
        texto: `Pago de ${euros(ctx.importe)} · marca ${meta.marca_nombre || meta.marca} (Stripe ${ctx.idPago}). Cuando esté activa, enviar el enlace de su cuota mensual.`,
      }));
    }
    if (meta.producto === 'marca-cuota' && meta.email) {
      try { await bajarCuotasDeMarcas(meta.email, meta.restauranteNombre ?? ''); } catch (e) {
        console.error('Marcas: no se pudo ajustar la cuota de las otras marcas', e);
        return fallo('Cuotas de marcas sin ajustar');
      }
    }
    // 0135 (09/12): Agencia DKitchen · alta automática del licenciado (cuenta, socio, código, Academia y bienvenida).
    if ((meta.producto === 'licencia' || meta.producto === 'licencia-pro') && meta.email) {
      const plan = meta.producto === 'licencia-pro' ? 'pro' : 'vitalicia';
      const altaLic = await darAccesoLicencia({
        email: meta.email, nombre: meta.nombreContacto || meta.restauranteNombre || '', plan, cliente: ctx.cliente,
        suscripcion: ctx.suscripcion, factura: ctx.idPago, primeros: meta.primeros_pro === '1', importe: ctx.importe,
      });
      if (!altaLic) {
        await enviarCorreoInterno(`LICENCIA PAGADA SIN ALTA (revisar): ${meta.email}`,
          `<p>El pago entró pero el alta automática falló. Stripe reintentará; si sigue fallando, da el alta a mano desde Central → Socios.</p>${filasCorreo([['Correo', meta.email], ['Plan', plan], ['Factura', ctx.idPago]])}`).catch(() => {});
        return fallo('Alta de licencia pendiente');
      }
      if (await marcarCorreoEnviado(`licencia:${ctx.idPago}`)) {
        await enviarBienvenidaLicencia(meta.email, meta.nombreContacto || '', altaLic, plan).catch((e) => console.error('Licencia: bienvenida no enviada', e));
      }
    }
    if (productoDirecto) {
      const filasAviso: [string, string | null | undefined][] = [
        ['Nombre', meta.nombreContacto],
        ['Negocio', meta.restauranteNombre],
        ['Correo', meta.email],
        ['Teléfono', meta.telefono],
        ['Factura (Stripe)', ctx.idPago],
      ];
      if (meta.marca_nombre) filasAviso.push(['Marca', meta.marca_nombre]);
      if (meta.tarifa) filasAviso.push(['Tarifa', productoDirecto.tarifas?.find((t) => t.id === meta.tarifa)?.nombre ?? meta.tarifa]);
      if (meta.producto === 'experience' && meta.formato_nombre) {
        filasAviso.push(
          ['Formato', meta.formato_nombre],
          ['Fecha', meta.fecha_evento],
          ['Aforo', `${meta.aforo} plazas`],
          ['Cocina', meta.cocina],
          ['Precio entrada', `${meta.precio_entrada} €`],
          ['Taquilla est.', `${meta.taquilla_estimada} €`]
        );
      }
      await enviarCorreoInterno(`PAGO DIRECTO (${euros(ctx.importe)}): ${productoDirecto.nombre} · ${meta.nombreContacto || meta.email}`,
        `<h2>${escaparHtml(productoDirecto.nombre)} pagado</h2>${filasCorreo(filasAviso)}`).catch(() => {});
    }
    return ok();
  }

  switch (meta.producto) {
    case 'auditoria': {
      if (meta.email) await crearProyecto('auditoria', 'pago', altaProyecto(ctx));
      await enviarCorreoInterno(`AUDITORÍA PAGADA (${euros(ctx.importe)}): ${meta.nombreContacto || meta.email}`,
        `<p>Han pagado la Auditoría + Escandallo. Agenda la reunión 1 a 1:</p>${filasCorreo([['Nombre', meta.nombreContacto], ['Correo', meta.email], ['Teléfono', meta.telefono], ['Restaurante', meta.restauranteNombre], ['Factura (Stripe)', ctx.idPago]])}`).catch((e) => console.error('Aviso de Auditoría no enviado', e));
      return ok();
    }

    case 'nucleo-operativo': {
      const enCuotas = meta.fase === 'cuotas';
      const esFundador = meta.fundador === 'signature';
      const importeEntrada = (esFundador ? FUNDADOR.signature.entrada : enCuotas ? BASE_OPERATIVA.fraccionado.cuotas * BASE_OPERATIVA.fraccionado.importeCuota : BASE_OPERATIVA.pagoUnico) * 100;
      if (esFundador && ctx.cliente) {
        try {
          const dentro = await comoAprovisionamiento(async (c) => (await c.query<{ ok: boolean }>('SELECT dk.fundador_signature_marcar($1, $2, $3) AS ok', [ctx.cliente, ctx.suscripcion ?? null, meta.email ?? null])).rows[0]?.ok === true);
          if (!dentro) {
            await enviarCorreoInterno(`FUNDADOR SIGNATURE FUERA DE PLAZO: ${meta.restauranteNombre || meta.email}`,
              `<p>Ha pagado Signature Fundador con el programa ya cerrado (plazas o plazo). Se le ha respetado el precio. Revisa en Central.</p>${filasCorreo([['Correo', meta.email], ['Cliente de Stripe', ctx.cliente], ['Suscripción', ctx.suscripcion]])}`).catch(() => {});
          }
        } catch (e) {
          console.error(`No se pudo ocupar la plaza de Fundador Signature (${ctx.idPago}):`, e);
          return fallo('Fallo marcando Fundador Signature');
        }
      }
      try {
        const pedido = await crearPedidoNivelB({
          producto: 'nucleo-operativo',
          referenciaPago: ctx.suscripcion ?? ctx.idPago,
          email: meta.email,
          nombreContacto: meta.nombreContacto,
          restauranteNombre: meta.restauranteNombre || undefined,
          importeCentimos: importeEntrada,
        });
        await crearProyecto('signature', 'pago', altaProyecto(ctx, { referencia: ctx.suscripcion ?? ctx.idPago, importe: importeEntrada, pedido_id: pedido.id }));
        if (!pedido.yaExistia) {
          await dispararTuberiaPostPago({
            id: pedido.id, producto: 'nucleo-operativo', token: pedido.token, email: meta.email,
            nombreContacto: meta.nombreContacto, restauranteNombre: meta.restauranteNombre || undefined,
            importeCentimos: importeEntrada, origen: ctx.origen,
          });
        }
      } catch (e) {
        console.error(`No se pudo procesar el pago de Signature (${ctx.idPago}):`, e);
        return fallo('Fallo procesando el pedido');
      }
      return ok();
    }

    case 'servicio-qr': {
      try {
        const r = await comoAprovisionamiento(async (c) => (await c.query<{ r: string }>('SELECT dk.registrar_pago_servicio($1, $2, $3, $4) AS r', [meta.restauranteId, meta.servicio, ctx.idPago, Number(meta.precio_centimos) || null])).rows[0]?.r);
        if (r === 'ok') {
          await enviarCorreoInterno(`NUEVO SERVICIO: ${meta.servicio} · ${meta.restauranteNombre}`,
            `<p><strong>${escaparHtml(meta.restauranteNombre)}</strong> (${escaparHtml(meta.email)}) ha contratado <strong>${escaparHtml(meta.servicio)}</strong>. Revisa la entrega en Central: ficha del cliente → Servicios.</p>${filasCorreo([['Factura (Stripe)', ctx.idPago]])}`).catch(() => {});
        }
      } catch (e) {
        console.error(`No se pudo registrar el servicio (${ctx.idPago}):`, e);
        return fallo('Fallo registrando servicio');
      }
      return ok();
    }

    case 'enlace-admin': {
      try {
        const r = await comoAprovisionamiento(async (c) => (await c.query<{ r: string }>('SELECT dk.aplicar_enlace_pago($1, $2, $3) AS r', [meta.enlaceId, ctx.idPago, ctx.cliente])).rows[0]?.r);
        if (r === 'ok') {
          // Alta de Central (01/11): cada servicio con seguimiento entra en su tablero (Servicios → …) ya pagado.
          for (const s of String(meta.servicios ?? '').split(',')) {
            if (s === 'signature' || s === 'experience' || s === 'auditoria') {
              await crearProyecto(s, 'pago', altaProyecto(ctx, { referencia: `${ctx.idPago}:${s}`, datos: { restaurante_id: meta.restauranteId, ...(meta.dk_prueba === '1' ? { prueba: true } : {}) } }));
            }
          }
          // Fundador desde el alta de Central (01/11): ocupa plaza y fija su precio (como /fundador). Las pruebas no gastan plaza.
          if (meta.fundador_qr === '1' && meta.dk_prueba !== '1' && ctx.cliente) {
            await comoAprovisionamiento((c) => c.query('SELECT dk.fundador_marcar($1)', [ctx.cliente])).catch((e) => console.error('Fundador (enlace de Central): no se pudo marcar', e));
          }
          // Acceso del cliente (01/11): el alta de Central crea la cuenta sin contraseña; al pagar le llega
          // el enlace para crearla y la bienvenida (Carta QR) o el paso siguiente («Mis servicios»).
          const servicios = String(meta.servicios ?? '').split(',').filter(Boolean);
          if (meta.email) {
            await enviarEnlaceDeContrasena(meta.email).catch((e) => console.error('Enlace de pago: no se pudo enviar el enlace de contraseña', e));
            if (servicios.includes('qr')) await enviarBienvenidaQr(meta.email, meta.nombreContacto || '', meta.restauranteNombre || '', meta.plan || 'ampliado').catch((e) => console.error('Bienvenida no enviada', e));
            const conSeguimiento = servicios.filter((s) => s === 'signature' || s === 'auditoria' || s === 'experience');
            if (conSeguimiento.length) {
              await enviarCorreoCliente(meta.email, `Pago recibido · siguiente paso para ${meta.restauranteNombre || 'tu proyecto'}`,
                `<p style="margin:0 0 12px">Hola${meta.nombreContacto ? ` ${escaparHtml(meta.nombreContacto)}` : ''},</p>
                 <p style="margin:0 0 12px">Tu pago está confirmado. Te acaba de llegar otro correo para crear tu contraseña.</p>
                 <p style="margin:0 0 12px">Después entra en <strong>Mis servicios</strong>: ahí ves en qué punto está cada servicio y nos mandas lo que necesitamos (${conSeguimiento.map((s) => s === 'signature' ? 'marca, colores, carta y fotos de tu app' : s === 'auditoria' ? 'tus canales y la fecha de la reunión' : 'el briefing de tu evento').join('; ')}).</p>`,
                { titulo: 'Tu siguiente paso', boton: { texto: 'Abrir Mis servicios', url: 'https://dkitchencorporate.es/mis-servicios' } }).catch((e) => console.error('Correo de siguiente paso no enviado', e));
            }
          }
          await enviarCorreoInterno(`PAGO DE ENLACE: ${meta.restauranteNombre}`,
            `<p><strong>${escaparHtml(meta.restauranteNombre)}</strong> (${escaparHtml(meta.email)}) ha pagado el enlace preparado en Central. Ya está aplicado.</p>${filasCorreo([['Importe hoy', euros(ctx.importe)], ['Factura (Stripe)', ctx.idPago]])}`).catch(() => {});
        }
      } catch (e) {
        console.error(`No se pudo aplicar el enlace de pago (${ctx.idPago}):`, e);
        return fallo('Fallo aplicando enlace');
      }
      return ok();
    }

    case 'qr-upgrade': {
      try {
        const destino = meta.planDestino === 'sala' ? 'sala' : 'ampliado';
        const aplicado = await comoAprovisionamiento(async (c) => (await c.query<{ ok: boolean }>('SELECT dk.aplicar_cambio_plan($1, $2, $3) AS ok', [meta.restauranteId, destino, ctx.suscripcion ?? ctx.idPago])).rows[0]?.ok === true);
        // Reenvío de Stripe de un upgrade ya aplicado: nada que hacer.
        if (!aplicado) return ok({ duplicado: true });
        // La anterior se cancela al momento: el día de cobro ya lo conserva la nueva.
        let anterior = 'sin suscripción anterior';
        if (meta.suscripcionAnterior?.startsWith('sub_')) {
          anterior = await stripe('DELETE', `/subscriptions/${meta.suscripcionAnterior}`, { prorate: false })
            .then(() => 'cancelada en Stripe')
            .catch((e) => `NO SE PUDO CANCELAR (${e instanceof Error ? e.message : e}): cancélala a mano en Stripe`);
        }
        await enviarCorreoInterno(`SUBIDA A ${nombrePlan(destino).toUpperCase()}: ${meta.restauranteNombre}`,
          `<p><strong>${escaparHtml(meta.restauranteNombre)}</strong> (${escaparHtml(meta.email)}) ha pasado al plan ${nombrePlan(destino)}.</p>${filasCorreo([
            ['Suscripción anterior', anterior], ['Suscripción nueva', ctx.suscripcion]])}`).catch(() => {});
      } catch (e) {
        console.error(`No se pudo aplicar el upgrade (${ctx.idPago}):`, e);
        return fallo('Fallo aplicando upgrade');
      }
      return ok();
    }

    case 'qr-menu':
    case 'fundador': {
      // Embudo (0032, fallo 9): /qr y /fundador también cuentan sus pagos.
      const r = meta.producto === 'fundador' ? await altaFundador(ctx) : await altaQr(ctx);
      if (r.status < 300) await comoAprovisionamiento((c) => c.query('SELECT dk.embudo_pagado($1)', [meta.producto === 'fundador' ? 'fundador' : 'qr'])).catch((e) => console.error('Embudo: no se pudo anotar el pago', e));
      return r;
    }

    default:
      console.warn(`Webhook de Stripe: cobro ${ctx.idPago} sin producto conocido (${meta.producto ?? '¿?'}).`);
      return ok();
  }
}

/**
 * Fundador (0051): misma alta que QR (plan Sala) y, después, la plaza. Si el
 * programa se cerró entre el checkout y el pago, se respeta igual (ya ha
 * pagado) y se avisa a karc0.
 */
async function altaFundador(ctx: Contexto) {
  const res = await altaQr(ctx);
  if (res.status !== 200 || !ctx.cliente) return res;
  try {
    const dentro = await comoAprovisionamiento(async (c) => (await c.query<{ ok: boolean }>('SELECT dk.fundador_marcar($1) AS ok', [ctx.cliente])).rows[0]?.ok === true);
    if (!dentro) {
      await enviarCorreoInterno(`FUNDADOR FUERA DE PLAZO: ${ctx.meta.restauranteNombre}`,
        `<p>Ha pagado Fundador con el programa ya cerrado (plazas o plazo). Se le ha respetado el precio. Revisa en Central.</p>${filasCorreo([['Correo', ctx.meta.email], ['Cliente de Stripe', ctx.cliente], ['Suscripción', ctx.suscripcion]])}`).catch(() => {});
    }
  } catch (e) {
    console.error(`No se pudo ocupar la plaza de Fundador (${ctx.idPago}):`, e);
    return fallo('Fallo marcando Fundador');
  }
  return res;
}

/**
 * Socio en el sistema (0052): si el pago llegó con código de vendedor, el alta
 * queda atribuida a ese socio. La base decide (código activo, la primera
 * atribución manda) y es idempotente; un fallo aquí nunca tumba el alta.
 */
async function atribuirVendedor(ctx: Contexto) {
  const codigo = String(ctx.meta.vendedor ?? '').trim();
  if (!codigo || !ctx.cliente) return;
  try {
    await comoAprovisionamiento((c) => c.query('SELECT dk.socio_atribuir($1, $2, $3)', [ctx.cliente, codigo, String(ctx.meta.vendedor_origen ?? 'enlace')]));
  } catch (e) {
    console.error(`No se pudo atribuir el alta al socio ${codigo} (${ctx.idPago}):`, e);
  }
}

async function altaQr(ctx: Contexto) {
  const { meta } = ctx;
  const { plan, restauranteNombre, slugBase, nombreContacto, email } = meta;
  const base = { idPago: ctx.idPago, idEvento: ctx.idEvento, referenciaCliente: ctx.cliente, email, restauranteNombre, nombreContacto };
  if (!esPlanQr(plan)) {
    await avisarAltaQr('fallo', base, `Pago sin plan válido en la metadata (plan=${String(plan)})`);
    return ok();
  }
  if (!restauranteNombre || !slugBase || !nombreContacto || !email || !ctx.cliente || !ctx.suscripcion) {
    await avisarAltaQr('fallo', { ...base, plan }, 'Pago con la metadata incompleta: falta local, slug, contacto, correo o suscripción');
    return ok();
  }
  // Stripe puede repetir un evento ya atendido: si este cliente ya tiene
  // restaurante, no se intenta crear la cuenta otra vez (daría un falso
  // «ALTA QR FALLIDA»). Si es un segundo local con el mismo correo, se avisa.
  if (await esClienteExistente(ctx.cliente).catch(() => false)) {
    const s = ctx.suscripcion ? await stripe('GET', `/subscriptions/${ctx.suscripcion}`).catch(() => null) : null;
    if (s?.metadata?.alta_hecha !== 'si') {
      await enviarCorreoInterno(`QR: cliente que ya tenía carta ha pagado otra alta (${restauranteNombre})`,
        `<p>El cliente de Stripe ya tiene un restaurante, así que no se ha creado otro automáticamente. Si es un segundo local, créalo en Central; si es un duplicado, reembolsa el cobro en Stripe.</p>${filasCorreo([['Restaurante pedido', restauranteNombre], ['Correo', email], ['Cliente de Stripe', ctx.cliente], ['Suscripción', ctx.suscripcion], ['Factura', ctx.idPago]])}`).catch(() => {});
      await avisarClienteAltaPendiente({ email, nombreContacto, restauranteNombre });
    }
    await atribuirVendedor(ctx);
    return ok({ duplicado: true });
  }
  const resultado = await aprovisionarClienteQr({
    idEvento: ctx.idEvento, email, nombreContacto, plan, restauranteNombre, slugBase,
    referenciaCliente: ctx.cliente,
    referenciaSuscripcion: ctx.suscripcion,
  });
  if (!resultado.ok) return resultado.motivo === 'db_fallo' ? fallo('Fallo aprovisionando') : ok({ aprovisionado: false });
  await atribuirVendedor(ctx);
  // Teléfono y dirección del alta (08/10, 0062): adelantan el montaje. Nunca tumban el alta.
  if (resultado.restauranteId && (ctx.meta.telefono || ctx.meta.direccion)) {
    await comoAprovisionamiento((c) => c.query('SELECT dk.alta_datos_local($1, $2, $3)', [resultado.restauranteId, String(ctx.meta.telefono ?? '').slice(0, 30) || null, String(ctx.meta.direccion ?? '').slice(0, 160) || null]))
      .catch((e) => console.error('Datos del local no guardados:', e));
  }
  // Marca para distinguir un reenvío de Stripe de un segundo local con el mismo correo.
  const sub = await stripe('POST', `/subscriptions/${ctx.suscripcion}`, { metadata: { alta_hecha: 'si' } }).catch(() => null);
  // Fecha del primer cobro (fin de la prueba) para el Admin del cliente (0072). Nunca tumba el alta.
  const finPrueba = Number(sub?.trial_end ?? 0);
  if (finPrueba > 0) {
    await comoAprovisionamiento((c) => c.query('SELECT dk.fijar_primer_cobro($1, $2::date)', [ctx.cliente, new Date(finPrueba * 1000).toISOString().slice(0, 10)]))
      .catch((e) => console.error('Primer cobro no guardado:', e));
  }
  return ok({ aprovisionado: true });
}
