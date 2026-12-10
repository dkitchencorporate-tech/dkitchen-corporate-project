import 'server-only';
import { comoAprovisionamiento } from '@/lib/db';
import { crearCuentaCliente, enviarEnlaceDeContrasena } from '@/lib/neon-auth';
import { enviarCorreoCliente, escaparHtml } from '@/lib/email';
import { LICENCIA } from '@/lib/pricing-config';

/**
 * Agencia DKitchen · alta automática del licenciado al pagar (09/12/2026, decisión de Alex; 0135).
 * 1) Cuenta en Neon Auth (si no existe). 2) dk.licencia_alta: socio activo con su código y su licencia
 * anotada. Idempotente: el webhook puede repetirse sin duplicar nada. Devuelve null si algo falla
 * (el webhook responde 500 y Stripe lo reintenta).
 */
export type AltaLicencia = { id: string; codigo: string; nueva: boolean; cuentaNueva: boolean };

export async function darAccesoLicencia(d: {
  email: string; nombre: string; plan: 'vitalicia' | 'pro'; cliente: string; suscripcion: string | null;
  factura: string; primeros: boolean; importe: number;
}): Promise<AltaLicencia | null> {
  let cuentaNueva = true;
  try { await crearCuentaCliente({ email: d.email, nombre: d.nombre || d.email.split('@')[0] }); }
  catch (e) {
    const t = String((e as Error).message) + String((e as { codigo?: string }).codigo ?? '');
    if (!/exist|already|USER_ALREADY/i.test(t)) { console.error('Licencia: cuenta no creada', e); return null; }
    cuentaNueva = false;
  }
  try {
    const r = await comoAprovisionamiento((c) => c.query<{ j: { id: string; codigo: string; nueva: boolean } }>(
      'SELECT dk.licencia_alta($1, $2, $3, $4, $5, $6, $7, $8) AS j',
      [d.email, d.nombre, d.plan, d.cliente, d.suscripcion ?? '', d.factura, d.primeros, d.importe]));
    const j = r.rows[0]?.j;
    if (!j?.codigo) return null;
    if (cuentaNueva) await enviarEnlaceDeContrasena(d.email).catch((e) => console.error('Licencia: enlace de contraseña no enviado', e));
    return { ...j, cuentaNueva };
  } catch (e) {
    console.error('Licencia: alta en la base fallida', e);
    return null;
  }
}

/** Correo de bienvenida con los pasos de acceso (uno por cobro: lo controla el webhook). */
export async function enviarBienvenidaLicencia(email: string, nombre: string, alta: AltaLicencia, plan: 'vitalicia' | 'pro'): Promise<void> {
  const enlace = `https://dkitchencorporate.es/?v=${alta.codigo}`;
  const reparto = plan === 'pro' ? LICENCIA.reparto.pro : LICENCIA.reparto.vitalicia;
  await enviarCorreoCliente(email, 'Bienvenido a Agencia DKitchen · tus accesos',
    `<p>Hola ${escaparHtml(nombre || '')}:</p>
     <p>¡Bienvenido! Tu licencia ${plan === 'pro' ? 'mensual Pro' : 'vitalicia'} de <strong>Agencia DKitchen</strong> ya está activa y tu agencia te espera. En pocos pasos tendrás todo listo para tu primera alta; vamos uno a uno:</p>
     ${alta.cuentaNueva
       ? '<p><strong>1. Tu contraseña.</strong> Abre el correo «Crea tu contraseña de DKitchen» que te acabamos de enviar y elígela. Su enlace dura 60 minutos; si se te pasa, pide otro en la entrada de Mi Agencia con «¿Olvidaste tu contraseña?».</p>'
       : '<p><strong>1. Tu acceso.</strong> Entra con tu cuenta de DKitchen de siempre (este mismo correo).</p>'}
     <p><strong>2. Entra en Mi Agencia</strong>, tu zona privada: <a href="https://agencia.dkitchencorporate.es/entrar">agencia.dkitchencorporate.es/entrar</a>. La primera vez activarás la verificación en dos pasos con una app como Google Authenticator: es un minuto y deja protegidos tu cartera y tus cobros.</p>
     <p><strong>3. Activa tu cobro con Stripe</strong> (unos 20 minutos). Es la pasarela con la que cobrarás a tus clientes, a tu nombre y directamente en tu cuenta. Lo tienes en Mi Agencia → Cobro, junto con tus datos fiscales, que salen como proveedor en los contratos de tus clientes.</p>
     <p><strong>4. Haz la Academia a tu ritmo</strong>: <a href="https://agencia.dkitchencorporate.es/academia">agencia.dkitchencorporate.es/academia</a>. Te prepara para tus primeras visitas: el producto, cómo presentarlo y qué responder. Al terminarla se abren solas las altas, tu enlace y tu QR.</p>
     <p><strong>Tu código:</strong> ${escaparHtml(alta.codigo)} · <strong>tu enlace personal:</strong> ${enlace}<br>
     Se activa al terminar tu puesta en marcha. Desde entonces, todo lo que entre por él (formularios, altas y pagos) queda a tu nombre.</p>
     <p>Si te atascas en cualquier paso, responde a este correo o pregunta en Mi Agencia → Soporte: te ayudamos.</p>
     <p><strong>Tu reparto:</strong> te quedas el ${reparto.signatureQr} % en Signature y Carta QR, el ${reparto.marcas} % en marcas y el ${reparto.experienceAuditoria} % en Experience y Auditoría.</p>
     <p>Tienes <strong>${LICENCIA.garantiaDias} días de garantía sin preguntas</strong>: si decides que no es para ti, responde a este correo y te devolvemos el 100 %.</p>
     <p>En un correo aparte te llegan tu factura y tu contrato de licencia con tus datos.</p>
     <p>Un saludo,<br>El equipo de DKitchen</p>`);
}
