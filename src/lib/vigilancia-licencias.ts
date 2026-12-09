import 'server-only';
import { comoAprovisionamiento } from '@/lib/db';
import { ErrorStripe, stripe } from '@/lib/payments/stripe';
import { enviarCorreoCliente, enviarCorreoInterno, escaparHtml } from '@/lib/email';

/**
 * Vigilancia de licenciados (0142 · 10/12/2026, aprobado por Alex con su abogado).
 * - Desconexión de su Stripe (aviso de Stripe al momento o comprobación diaria): licencia suspendida, incidencia
 *   grave, aviso a Dirección con sus clientes y aviso al licenciado. Sus clientes NO se cortan (contrato 6.5 y 12.3).
 * - Cuenta parada por Stripe: incidencia y «cobro listo» apagado hasta que Stripe la reactive.
 * - Resumen diario a Dirección de incidencias abiertas y clientes en impago.
 */
type Desconexion = { nuevo: boolean; licencia?: string; email?: string; nombre?: string; codigo?: string;
  clientes?: { id: string; nombre: string; acceso: string; impago_desde: string | null }[] };

export async function registrarDesconexion(cuenta: string, origen: string): Promise<Desconexion> {
  const r = await comoAprovisionamiento(async (c) => (await c.query<{ v: Desconexion }>('SELECT dk.licencia_desconectada($1, $2) AS v', [cuenta, origen])).rows[0]?.v);
  if (!r?.nuevo) return r ?? { nuevo: false };
  const clientes = r.clientes ?? [];
  await enviarCorreoInterno(`LICENCIADO DESCONECTADO: ${r.nombre ?? cuenta} (${clientes.length} clientes)`,
    `<p>La cuenta de Stripe de <strong>${escaparHtml(r.nombre ?? '')}</strong> (código ${escaparHtml(r.codigo ?? '')}) se ha desconectado de la Plataforma (${escaparHtml(origen)}).</p>
     <p>Hecho automáticamente: licencia <strong>suspendida</strong> (no puede dar altas) e incidencia grave abierta en Central → Vigilancia.</p>
     <p><strong>Sus clientes no se han cortado.</strong> Siguen con su servicio. Siguiente paso (contrato, cláusulas 6.5, 6.6 y 12.3): pedirle por escrito el traspaso de los datos de cobro y contactar con cada cliente para que DKitchen pase a cobrarles.</p>
     <ul>${clientes.map((x) => `<li>${escaparHtml(x.nombre)}${x.impago_desde ? ' · en impago' : ''}</li>`).join('') || '<li>Sin clientes activos.</li>'}</ul>`).catch((e) => console.error('Vigilancia: aviso interno fallido', e));
  if (r.email) {
    await enviarCorreoCliente(r.email, 'Tu cuenta de cobro se ha desconectado de Agencia DKitchen',
      `<p>Hola ${escaparHtml(r.nombre ?? '')}:</p>
       <p>Hemos detectado que tu cuenta de Stripe se ha desconectado de la Plataforma. Mientras lo revisamos, tu licencia queda <strong>suspendida</strong>: no se pueden dar altas nuevas. Tus clientes siguen con su servicio con normalidad.</p>
       <p>Si ha sido un error, responde a este correo hoy mismo y te ayudamos a volver a conectarla. Si quieres dejar la licencia, también lo vemos contigo.</p>
       <p>Te recordamos que, según tu contrato de licencia (cláusulas 6.5 y 6.6) y tu Código de conducta (compromiso 1), mantener la cuenta conectada mientras tengas clientes activos es una obligación, y que desconectarla sin aviso previo es un incumplimiento grave que ha quedado registrado.</p>
       <p>Un saludo,<br>El equipo de DKitchen</p>`).catch((e) => console.error('Vigilancia: aviso al licenciado fallido', e));
  }
  return r;
}

/** Stripe para o reanuda los cobros de su cuenta (account.updated o la comprobación diaria). */
export async function registrarEstadoCuenta(cuenta: string, puedeCobrar: boolean, antes: boolean | null): Promise<void> {
  await comoAprovisionamiento((c) => c.query('SELECT dk.licencia_marcar_cobro($1, $2)', [cuenta, puedeCobrar]));
  if (antes === true && !puedeCobrar) {
    const r = await comoAprovisionamiento(async (c) => (await c.query<{ v: { nuevo: boolean; nombre?: string } }>(
      'SELECT dk.licencia_evento($1, $2, $3, NULL, NULL) AS v', [cuenta, 'cuenta_parada', `${cuenta}:${new Date().toISOString().slice(0, 10)}`])).rows[0]?.v);
    if (r?.nuevo) await enviarCorreoInterno(`LICENCIADO: Stripe ha parado sus cobros (${r.nombre ?? cuenta})`,
      `<p>Stripe ha desactivado los cobros de la cuenta de ${escaparHtml(r.nombre ?? cuenta)}. Sus altas quedan en pausa hasta que Stripe la reactive. Incidencia abierta en Central → Vigilancia.</p>`).catch(() => {});
  }
}

/** Comprobación diaria contra Stripe de todas las cuentas de licenciados (cron). */
export async function vigilarLicencias(): Promise<{ revisadas: number; desconectadas: number; paradas: number; errores: number }> {
  const lista = await comoAprovisionamiento(async (c) => (await c.query<{ v: { cuenta: string; cobro_listo: boolean }[] }>('SELECT dk.licencias_a_vigilar() AS v')).rows[0]?.v ?? []);
  let desconectadas = 0; let paradas = 0; let errores = 0;
  for (const l of lista) {
    try {
      const a = await stripe('GET', `/accounts/${l.cuenta}`);
      const puede = a?.charges_enabled === true && a?.details_submitted === true;
      if (l.cobro_listo && !puede) paradas++;
      await registrarEstadoCuenta(l.cuenta, puede, l.cobro_listo);
    } catch (e) {
      // Sin acceso a la cuenta = la desconectó (o la cerró). Un fallo de permisos de NUESTRA clave no cuenta.
      const msg = e instanceof Error ? e.message : String(e);
      if (e instanceof ErrorStripe && /revoked|does not have access to account|account_invalid/i.test(`${e.codigo ?? ''} ${msg}`) && !/more_permissions_required|permission/i.test(`${e.codigo ?? ''} ${msg}`)) {
        const r = await registrarDesconexion(l.cuenta, 'comprobación diaria');
        if (r.nuevo) desconectadas++;
      } else { errores++; console.error('Vigilancia: no se pudo comprobar la cuenta', l.cuenta, msg); }
    }
  }
  // Resumen a Dirección solo si hay algo abierto.
  const res = await comoAprovisionamiento(async (c) => (await c.query<{ v: { incidencias: { licenciado: string; tipo: string; gravedad: string; titulo: string; veces: number }[]; impagos: { licenciado: string; cliente: string; desde: string }[] } }>('SELECT dk.vigilancia_resumen() AS v')).rows[0]?.v);
  if (res && (res.incidencias.length || res.impagos.length || errores)) {
    await enviarCorreoInterno(`Vigilancia de licenciados: ${res.incidencias.length} incidencias abiertas · ${res.impagos.length} clientes en impago`,
      `<p><strong>Incidencias abiertas</strong></p><ul>${res.incidencias.map((x) => `<li>${x.gravedad === 'grave' ? '🔴' : '🟡'} ${escaparHtml(x.licenciado ?? '')}: ${escaparHtml(x.titulo)}${x.veces > 1 ? ` (×${x.veces})` : ''}</li>`).join('') || '<li>Ninguna.</li>'}</ul>
       <p><strong>Clientes de licenciados en impago</strong></p><ul>${res.impagos.map((x) => `<li>${escaparHtml(x.cliente)} (de ${escaparHtml(x.licenciado ?? '')}) desde ${escaparHtml(String(x.desde).slice(0, 10))}</li>`).join('') || '<li>Ninguno.</li>'}</ul>
       ${errores ? `<p>⚠️ ${errores} cuentas no se pudieron comprobar hoy (ver registros de Vercel).</p>` : ''}
       <p>Detalle y acciones: Central → Vigilancia.</p>`).catch(() => {});
  }
  return { revisadas: lista.length, desconectadas, paradas, errores };
}

/** Evento de cobro de un cliente del licenciado (webhook de Connect). Solo cobros de la Plataforma. */
export async function registrarEventoCobro(cuenta: string, tipo: 'pagado' | 'fallido' | 'devuelto' | 'disputa' | 'cancelada',
  ref: string, cliente: string | null, importe: number | null): Promise<void> {
  const r = await comoAprovisionamiento(async (c) => (await c.query<{ v: { nuevo: boolean; nombre?: string } }>(
    'SELECT dk.licencia_evento($1, $2, $3, $4, $5) AS v', [cuenta, tipo, ref, cliente, importe])).rows[0]?.v);
  if (r?.nuevo && tipo === 'disputa') {
    await enviarCorreoInterno(`DISPUTA en un cliente de ${r.nombre ?? cuenta}`,
      `<p>Un cliente de ${escaparHtml(r.nombre ?? cuenta)} ha abierto una disputa con su banco (${escaparHtml(ref)}${importe ? `, ${(importe / 100).toFixed(2).replace('.', ',')} €` : ''}). Incidencia grave abierta en Central → Vigilancia.</p>`).catch(() => {});
  }
}
