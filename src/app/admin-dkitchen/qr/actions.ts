'use server';

import { enCuentaDeRestaurante } from '@/lib/cuenta-licenciado';
import { PLANTILLAS, limpiarFirma } from '@/lib/composiciones';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { crearCuentaCliente, enviarEnlaceDeContrasena } from '@/lib/neon-auth';
import { enviarBienvenidaQr } from '@/lib/bienvenida';
import { comoAprovisionamiento, comoCliente } from '@/lib/db';
import { crearCheckoutEnlaceAdmin, asegurarCupon } from '@/lib/payments/cobros';
import { textoReparto } from '@/lib/reparto';
import { exigirAdmin } from '@/lib/guard-admin';
import {
  cambiarEstadoCliente, cambiarPlanCliente, regalarTodo, cargarCartaDemo, crearEnlace, fijarUrlEnlace, anularEnlace, fichaCliente, responderTicket, cambiarEstadoSolicitudQr, guardarDisenoCentral, adminServicio, adminConexionTpv,
  archivarCliente, marcarDemo, programarBaja, anularBaja, clienteStripeAdmin,
} from '@/lib/admin-clientes';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_PUESTA } from '@/lib/socio-codigo';
import { cancelarTodoAlFinalDelPeriodo, reanudarTodo, cancelarSuscripcionesDePrueba } from '@/lib/payments/stripe';
import { enviarCorreoCliente, enviarCorreoInterno, escaparHtml, escaparTexto } from '@/lib/email';
import { cifrar } from '@/lib/cifrado';
import { guardarTraducciones, type Traduccion } from '@/lib/idiomas';
import { esPlanQr, nombrePlan, QR_MENU, FUNDADOR, BASE_OPERATIVA, EXPERIENCE, AUDITORIA_CANALES } from '@/lib/pricing-config';
import { validarYCalcularAlta, type DatosAlta4Pasos, type LineaDesglose } from '@/lib/alta-unica';
export type { DatosAlta4Pasos, LineaDesglose };
import { estadoFundador } from '@/lib/fundador';

/**
 * Acciones del super admin. Doble cerrojo: exigirAdmin() aquí y dk.es_admin()
 * dentro de cada función SQL (0021). Las Server Actions de Next rechazan
 * peticiones cuyo Origin no coincide con el Host (protección CSRF nativa).
 * Todo valor que llega del formulario se valida con lista blanca.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ESTADOS_SOLICITUD = ['solicitado', 'presupuestado', 'pagado', 'en_produccion', 'enviado'];

function uuid(valor: FormDataEntryValue | null): string {
  const v = String(valor ?? '');
  if (!UUID.test(v)) throw new Error('Identificador no válido.');
  return v;
}

export async function cambiarEstadoAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const estado = String(formulario.get('estado'));
  if (estado !== 'activo' && estado !== 'suspendido') throw new Error('Estado no válido.');
  await cambiarEstadoCliente(jwt, id, estado);
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function cambiarPlanAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const plan = String(formulario.get('plan'));
  if (!esPlanQr(plan)) throw new Error('Plan no válido.');
  await cambiarPlanCliente(jwt, id, plan);
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function responderTicketAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('ticketId'));
  const respuesta = String(formulario.get('respuesta') ?? '').trim();
  if (!respuesta || respuesta.length > 4000) throw new Error('La respuesta debe tener entre 1 y 4000 caracteres.');
  // Fallo 4 del recorrido 114: el borrador N2 trae huecos que hay que rellenar antes de enviar.
  if (/\[(respuesta|pasos)\]/i.test(respuesta)) redirect('/admin-dkitchen/soporte?e=hueco');
  const cerrar = formulario.get('cerrar') === 'on';

  const destino = await responderTicket(jwt, id, respuesta, cerrar);
  if (destino?.email) {
    try {
      await enviarCorreoCliente(
        destino.email,
        `Respuesta a tu consulta: ${destino.asunto}`,
        `<p style="margin:0 0 12px">Hola, hemos respondido a tu consulta <strong>«${escaparHtml(destino.asunto)}»</strong> sobre ${escaparHtml(destino.restaurante)}:</p>` +
          `<div style="border-left:3px solid #6E0C2B;background:#F6F5F3;border-radius:8px;padding:14px 16px;white-space:pre-wrap">${escaparTexto(respuesta, 4000)}</div>` +
          `<p style="margin:16px 0 0;font-size:14px;color:#6B6560">También la tienes en tu Admin, en Soporte. Si necesitas algo más, responde a este correo.</p>`,
        { titulo: 'Te hemos respondido', boton: { texto: 'Ver en mi Admin', url: 'https://dkitchencorporate.es/panel?pestana=soporte' } }
      );
    } catch (error) {
      // La respuesta ya quedó guardada y visible en el Admin del cliente.
      console.error('Aviso de respuesta de ticket no enviado:', (error as Error).message);
    }
  }
  revalidatePath('/admin-dkitchen/soporte');
}

export async function estadoSolicitudAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('solicitudId'));
  const estado = String(formulario.get('estado'));
  if (!ESTADOS_SOLICITUD.includes(estado)) throw new Error('Estado no válido.');
  await cambiarEstadoSolicitudQr(jwt, id, estado);
  revalidatePath('/admin-dkitchen/soporte');
  revalidatePath('/admin-dkitchen/servicios/qr');
}

export async function asignarDisenoAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const plantilla = String(formulario.get('plantilla'));
  const nivel = String(formulario.get('nivel'));
  const fondo = String(formulario.get('fondo') ?? 'papel');
  const letra = String(formulario.get('letra') ?? 'sans');
  const colorBruto = String(formulario.get('color') ?? '').trim();
  if (!(PLANTILLAS as readonly string[]).includes(plantilla) || !['esencial', 'autor', 'signature'].includes(nivel)
      || !['papel', 'blanco', 'oscuro'].includes(fondo) || !['sans', 'serif'].includes(letra)) {
    throw new Error('Diseño no válido.');
  }
  const color = /^#[0-9a-fA-F]{6}$/.test(colorBruto) ? colorBruto.toUpperCase() : null;
  // R3 (0096): la firma de la carta también se monta desde Central.
  const firma = limpiarFirma({
    lema: formulario.get('lema'), destacados: formulario.get('destacados'), nota: formulario.get('nota'),
    autor: formulario.get('autor'), adorno: formulario.get('adorno'),
  });
  await guardarDisenoCentral(jwt, id, { plantilla, nivel, color, fondo, letra, firma });
  const slug = String(formulario.get('slug') ?? '').replace(/[^a-z0-9-]/gi, '');
  if (slug) revalidatePath(`/m/${slug}`);
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

const SERVICIOS_ADMIN = ['setup_esencial', 'setup_experto', 'idiomas', 'idioma_extra', 'plano_mesas', 'app_sala', 'conexion_tpv', 'pack_sala'];
const PUNTOS_SETUP = ['carta', 'imagenes', 'banner', 'google', 'redes', 'material', 'soporte', 'formacion'];

export async function servicioAdminAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const servicio = String(formulario.get('servicio'));
  const accion = String(formulario.get('accion'));
  // Fuera regalos (0061): un módulo se activa pagando (enlace de pago) o con la prueba con fecha.
  if (!SERVICIOS_ADMIN.includes(servicio) || !['cancelar', 'entregado'].includes(accion)) throw new Error('Acción no válida.');
  await adminServicio(jwt, id, servicio, accion);
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function checklistSetupAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const servicio = String(formulario.get('servicio'));
  if (!['setup_esencial', 'setup_experto'].includes(servicio)) throw new Error('Servicio no válido.');
  const lista = Object.fromEntries(PUNTOS_SETUP.map((p) => [p, formulario.get(p) === 'on']));
  await adminServicio(jwt, id, servicio, 'checklist', lista);
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function conexionTpvAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const proveedor = String(formulario.get('proveedor') ?? '').trim().slice(0, 40);
  const endpoint = String(formulario.get('endpoint') ?? '').trim();
  const credencial = String(formulario.get('credencial') ?? '').trim();
  if (proveedor.length < 2 || !/^https:\/\/[^\s]+$/.test(endpoint)) throw new Error('Proveedor y URL https obligatorios.');
  // La credencial (cabecera Authorization completa, p. ej. "Bearer xxx") se cifra aquí; vacía = mantener la actual
  await adminConexionTpv(jwt, id, proveedor, endpoint, credencial ? cifrar(credencial) : null, formulario.get('activa') === 'on');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

/** Traducciones del Pack de idiomas: solo DKitchen escribe (0028). */
export async function guardarTraduccionesAdminAction(restauranteId: string, lista: Traduccion[]) {
  if (!UUID.test(restauranteId)) throw new Error('Identificador no válido.');
  const jwt = await exigirAdmin();
  const limpia = (lista ?? [])
    .filter((t) => ['plato', 'seccion'].includes(t.entidad) && UUID.test(t.entidadId) && ['en', 'fr', 'de', 'it', 'pt', 'ca'].includes(t.idioma)
      && ['nombre', 'descripcion'].includes(t.campo))
    .slice(0, 600)
    .map((t) => ({ ...t, texto: String(t.texto ?? '').slice(0, 300) }));
  await guardarTraducciones(jwt, restauranteId, limpia).catch(() => { throw new Error('No se pudieron guardar las traducciones.'); });
  revalidatePath(`/admin-dkitchen/qr/${restauranteId}`);
}

// ---------------------------------------------------------------------------
// Alta manual de clientes (demos comerciales o cortesía) — 0029
// ---------------------------------------------------------------------------
const CORREO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const slugBase = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'local';

/**
 * Crea cuenta (Neon Auth) + restaurante sin pago. Reutiliza el mismo
 * aprovisionamiento que el alta pagada, con referencias «cortesia-…» (no hay
 * cobro que seguir, nunca entra en gracia). El cliente recibe el correo para
 * fijar su contraseña. Opcional: regalarle todo y cargar una carta de ejemplo.
 */
export async function crearClienteAction(datos: { email: string; contacto: string; local: string; plan: string; todo: boolean; dias?: number | null; demoInterna: boolean; cartaEjemplo: boolean }): Promise<{ id?: string; error?: string }> {
  const jwt = await exigirAdmin();
  const email = String(datos.email ?? '').trim().toLowerCase();
  const contacto = String(datos.contacto ?? '').trim().slice(0, 80);
  const local = String(datos.local ?? '').trim().slice(0, 80);
  const plan = esPlanQr(datos.plan) ? datos.plan : 'basico';
  if (!CORREO.test(email) || email.length > 254) return { error: 'El correo no es válido.' };
  if (contacto.length < 2 || local.length < 2) return { error: 'Pon el nombre del contacto y del local.' };

  let identidad: string;
  try { identidad = (await crearCuentaCliente({ email, nombre: contacto })).id; }
  catch { return { error: 'Ese correo ya tiene cuenta o Neon Auth no respondió. Usa otro correo (p. ej. tu+demo1@gmail.com).' }; }

  const ref = 'cortesia-' + randomUUID();
  const { rows } = await comoAprovisionamiento((c) =>
    c.query<{ restaurante_id: string }>('SELECT * FROM dk.aprovisionar_cliente_qr($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      [ref, identidad, email, contacto, plan, local, slugBase(local), ref, ref]));
  const id = rows[0]?.restaurante_id;
  if (!id) return { error: 'No se pudo crear el restaurante.' };
  // Sin regalos (0061): la prueba siempre tiene fecha; «todo sin fecha» solo en una cuenta demo interna.
  const dias = Math.round(Number(datos.dias ?? 15));
  if (datos.todo && (!Number.isFinite(dias) || dias < 1 || dias > 120)) return { error: 'La prueba debe durar entre 1 y 120 días.' };
  if (datos.demoInterna) { await marcarDemo(jwt, id, true); await regalarTodo(jwt, id, null); }
  else if (datos.todo) await regalarTodo(jwt, id, dias);
  if (datos.cartaEjemplo) await cargarCartaDemo(jwt, id).catch(() => 0);
  // 14/10: el alta manual también avisa al buzón interno (antes solo lo hacía el alta pagada) y dice si salieron los correos.
  const enlace = await enviarEnlaceDeContrasena(email).then(() => 'enviado', (e) => { console.error('Alta manual: no se pudo enviar el enlace de contraseña', e); return 'FALLÓ'; });
  const bienvenida = await enviarBienvenidaQr(email, contacto, local, plan).then(() => 'enviada', (e) => { console.error('Alta manual: bienvenida no enviada', e); return 'FALLÓ'; });
  const modo = datos.demoInterna ? 'demo interna' : datos.todo ? `prueba con todo incluido · ${dias} días` : 'solo cuenta';
  await enviarCorreoInterno(`NUEVA ALTA QR (manual): ${local} (${plan})`,
    `<p><strong>${escaparHtml(local)}</strong> · ${escaparHtml(contacto)} · ${escaparHtml(email)}</p><p>Plan ${escaparHtml(plan)} · ${escaparHtml(modo)} · sin cobro.</p><p>Enlace «Crea tu contraseña»: <strong>${enlace}</strong> · Bienvenida: <strong>${bienvenida}</strong>.</p>`)
    .catch((e) => console.error('Alta manual: aviso interno no enviado', e));
  revalidatePath('/admin-dkitchen/qr');
  return { id };
}

export async function regalarTodoAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  // Duración de la prueba «todo incluido» (0034): 15/30 días, hasta una fecha o sin fin.
  const opcion = String(formulario.get('dias') ?? '15');
  let dias: number | null = null;
  if (opcion === 'fecha') {
    const hasta = String(formulario.get('hasta') ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(hasta)) throw new Error('Elige la fecha de fin de la prueba.');
    dias = Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000);
  } else if (opcion !== 'sin') {
    dias = Number(opcion);
  }
  if (dias !== null && (!Number.isInteger(dias) || dias < 1 || dias > 120)) throw new Error('La prueba debe durar entre 1 y 120 días.');
  await regalarTodo(jwt, id, dias);
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function cartaDemoAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  await cargarCartaDemo(jwt, id);
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function reenviarAccesoAction(formulario: FormData) {
  await exigirAdmin();
  const email = String(formulario.get('email') ?? '').trim();
  if (!CORREO.test(email)) throw new Error('Correo no válido.');
  await enviarEnlaceDeContrasena(email);
}

// ---------------------------------------------------------------------------
// Enlaces de pago a medida (0030): el super admin decide qué y cuánto
// ---------------------------------------------------------------------------
const NOMBRES: Record<string, string> = {
  setup_esencial: 'Puesta a punto', setup_experto: 'Carta de Autor', idiomas: 'Idiomas (antiguo)', idioma_extra: 'Idioma extra', plano_mesas: 'Plano de mesas',
  app_sala: 'App de sala', conexion_tpv: 'Conexión TPV', pack_sala: 'Pack Sala',
};

export async function crearEnlaceAction(d: { restauranteId: string; plan: string; servicios: string[]; primer: number; mensual: number; nota: string; enviar: boolean }): Promise<{ url?: string; error?: string }> {
  if (!UUID.test(d.restauranteId)) return { error: 'Cliente no válido.' };
  const jwt = await exigirAdmin();
  const plan = esPlanQr(d.plan) ? d.plan : null;
  const servicios = [...new Set((d.servicios ?? []).filter((s) => SERVICIOS_ADMIN.includes(s)))];
  const primer = Math.round(Number(d.primer) * 100), mensual = Math.round(Number(d.mensual || 0) * 100);
  if (!plan && servicios.length === 0) return { error: 'Elige un plan o al menos un servicio.' };
  if (!Number.isFinite(primer) || primer < 100 || primer > 1000000) return { error: 'El primer cobro debe estar entre 1 € y 10.000 €.' };
  if (!Number.isFinite(mensual) || mensual < 0 || mensual > 1000000) return { error: 'La cuota mensual no es válida.' };
  const ficha = await fichaCliente(jwt, d.restauranteId);
  if (!ficha?.restaurante || !ficha.email) return { error: 'El cliente no tiene correo.' };

  const id = await crearEnlace(jwt, d.restauranteId, { plan, servicios, primer, mensual, nota: String(d.nota ?? '').slice(0, 300) });
  const concepto = [plan ? `Plan ${nombrePlan(plan)}` : null, ...servicios.map((s) => NOMBRES[s])].filter(Boolean).join(' + ');
  let url: string;
  try {
    ({ url } = await enCuentaDeRestaurante(d.restauranteId, () => crearCheckoutEnlaceAdmin({
      enlaceId: id, restauranteId: d.restauranteId, restauranteNombre: ficha.restaurante.nombre, email: ficha.email!,
      concepto, primerCentimos: primer, mensualCentimos: mensual, origen: process.env.NEXT_PUBLIC_SITE_URL || 'https://dkitchencorporate.es',
    })));
  } catch (e) {
    await anularEnlace(jwt, id).catch(() => {});
    return { error: e instanceof Error ? e.message : 'Stripe no respondió.' };
  }
  await fijarUrlEnlace(jwt, id, url);
  if (d.enviar) {
    const importe = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
    await enviarCorreoCliente(ficha.email, `Tu enlace de pago · ${ficha.restaurante.nombre}`,
      `<p>Hola${ficha.contacto ? ' ' + escaparHtml(ficha.contacto) : ''},</p>
       <p>Te dejamos preparado el enlace para activar <strong>${escaparHtml(concepto)}</strong> en ${escaparHtml(ficha.restaurante.nombre)}.</p>
       <p>Primer pago: <strong>${importe(primer)}</strong>${mensual ? ` · después ${importe(mensual)}/mes, sin permanencia` : ' · pago único'}.</p>
       ${d.nota ? `<p>${escaparHtml(d.nota)}</p>` : ''}
       <p><a href="${url}" style="display:inline-block;background:#6E0C2B;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Pagar de forma segura</a></p>
       <p>En cuanto se confirme el pago, se activa solo en tu Admin.</p>`).catch((e) => console.error('Enlace creado, pero no se pudo enviar el correo', e));
  }
  revalidatePath(`/admin-dkitchen/qr/${d.restauranteId}`);
  return { url };
}

export async function anularEnlaceAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('enlaceId'));
  const rest = uuid(formulario.get('restauranteId'));
  await anularEnlace(jwt, id);
  revalidatePath(`/admin-dkitchen/qr/${rest}`);
}

// ---------------------------------------------------------------------------
// Bloque 1b (0061): baja al final del periodo, archivo, demo interna y modo soporte
// ---------------------------------------------------------------------------
const MOTIVOS_BAJA = ['Lo pide el cliente', 'Impago', 'Cierra el local', 'Se va a otra solución', 'Prueba sin pagar', 'Duplicado o error', 'Otro'];
const fechaLarga = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
const hoyMadrid = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });

/**
 * Dar de baja desde Central: cancela en Stripe TODAS sus suscripciones al
 * final del periodo pagado (sin reembolsos) y deja la fecha en la base. Ese
 * día el webhook (o el cron, de respaldo) suspende el local: carta pública
 * fuera, panel cerrado y arranca el borrado a 60 días. Sin suscripción viva
 * (prueba, cortesía antigua), la baja es inmediata. Correo al cliente si se pide.
 */
export async function darDeBajaAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const motivoLista = String(formulario.get('motivo') ?? '');
  const detalle = String(formulario.get('detalle') ?? '').trim().slice(0, 600);
  if (!MOTIVOS_BAJA.includes(motivoLista)) throw new Error('Elige el motivo de la baja.');
  if (formulario.get('confirmo') !== 'on') throw new Error('Marca la casilla de confirmación.');
  const avisar = formulario.get('avisar') === 'on';

  let fecha = hoyMadrid();
  let stripeTxt = 'Sin suscripción en Stripe: baja inmediata.';
  const cliente = await clienteStripeAdmin(jwt, id);
  if (cliente) {
    const r = await enCuentaDeRestaurante(id, () => cancelarTodoAlFinalDelPeriodo(cliente));
    if (r.ok && r.finPeriodo) {
      fecha = new Date(r.finPeriodo * 1000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
      stripeTxt = `Stripe: ${r.n} suscripción(es) cancelada(s) al final del periodo.`;
    } else if (!r.ok && !/no tiene suscripciones activas/.test(r.error)) {
      // No se toca la base si Stripe falla: así no queda una baja a medias.
      throw new Error(`Stripe no respondió y no se ha dado de baja: ${r.error}`);
    }
  }
  const motivo = detalle ? `${motivoLista}: ${detalle}` : motivoLista;
  const b = await programarBaja(jwt, id, fecha, motivo);
  await enviarCorreoInterno(`BAJA desde Central: ${b.nombre}`,
    `<p><strong>${escaparHtml(b.nombre)}</strong>: ${b.inmediata ? 'baja inmediata' : `deja de estar activo el ${escaparHtml(fechaLarga(fecha))}`}.</p><p>${escaparHtml(stripeTxt)}</p><p>Motivo: ${escaparHtml(motivo)}</p>`).catch(() => {});
  if (avisar && b.email) {
    // 0081: día 0 del reenganche («las puertas siguen abiertas») y alta en la lista de exclientes.
    const { prepararReenganche, bloquePuertasAbiertas, cabecerasBaja } = await import('@/lib/reenganche');
    const reenganche = await prepararReenganche(id);
    await enviarCorreoCliente(b.email, `Baja confirmada · ${b.nombre}`,
      `<p>Hola${b.contacto ? ' ' + escaparHtml(b.contacto) : ''},</p>
       <p>Te confirmamos la baja de la carta digital de <strong>${escaparHtml(b.nombre)}</strong>.${cliente ? ' Ya no se te volverá a cobrar.' : ''}</p>
       <p>${b.inmediata ? 'La carta deja de estar disponible hoy.' : `Tu carta y tu Admin siguen activos hasta el <strong>${escaparHtml(fechaLarga(fecha))}</strong>, el final del periodo que ya pagaste.`} Después, tu QR mostrará una página informativa (nunca un error) y guardaremos tu carta 60 días por si quieres volver o pedirnos una copia.</p>
       <p>Si ha sido un error o quieres contarnos algo, responde a este correo.</p>
       ${bloquePuertasAbiertas(reenganche.vuelta, reenganche.bajaLista)}`,
      { titulo: 'Baja confirmada', cabeceras: cabecerasBaja(reenganche.bajaLista) }).catch((e) => console.error('Baja: correo al cliente no enviado', e));
  }
  if (b.inmediata) revalidatePath('/m/[slug]', 'page');
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

/** Anular una baja que aún no ha llegado: vuelve a activar la renovación en Stripe y borra la fecha. */
export async function anularBajaAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const cliente = await clienteStripeAdmin(jwt, id);
  if (cliente) {
    const r = await enCuentaDeRestaurante(id, () => reanudarTodo(cliente));
    if (!r.ok) throw new Error(`Stripe no respondió y la baja sigue programada: ${r.error}`);
  }
  await anularBaja(jwt, id);
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function archivarAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const archivar = formulario.get('archivar') === '1';
  await archivarCliente(jwt, id, archivar);
  // Cliente de PRUEBA archivado: sus suscripciones (cupón del 100 %) se cancelan ya en Stripe.
  if (archivar) {
    const cliente = await clienteStripeAdmin(jwt, id).catch(() => null);
    if (cliente) await enCuentaDeRestaurante(id, () => cancelarSuscripcionesDePrueba(cliente));
  }
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function demoInternaAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  await marcarDemo(jwt, id, formulario.get('demo') === '1');
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

/**
 * «Entrar en su Admin» (modo soporte): el Admin normal pasa a mostrar ESE
 * local, como la puesta a punto del socio (cookie de 12 h). La base solo lo
 * permite al super admin con 2FA (dk.gestiona, 0061) y cada cambio queda en
 * el historial como «DKitchen». El cobro sigue gestionándose en la ficha.
 */
export async function entrarSoporteAction(formulario: FormData) {
  await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  (await cookies()).set(COOKIE_PUESTA, id, { path: '/', maxAge: 12 * 3600, httpOnly: true, secure: true, sameSite: 'lax' });
  // Ficha 360 (tarea 4): cada editor se abre directamente en su pantalla del Admin.
  const pestana = String(formulario.get('pestana') ?? '');
  redirect(PESTANAS_SOPORTE.includes(pestana) ? `/panel?pestana=${pestana}` : '/panel');
}

export async function asignarComercialAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const comercial = String(formulario.get('comercial') ?? '').trim();
  const { asignarComercialCliente } = await import('@/lib/admin-clientes');
  await asignarComercialCliente(jwt, id, comercial);
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

export async function asignarSiguientePasoAction(formulario: FormData) {
  const jwt = await exigirAdmin();
  const id = uuid(formulario.get('restauranteId'));
  const paso = String(formulario.get('siguientePaso') ?? '').trim();
  const { asignarSiguientePasoCliente } = await import('@/lib/admin-clientes');
  await asignarSiguientePasoCliente(jwt, id, paso);
  revalidatePath('/admin-dkitchen/qr');
  revalidatePath(`/admin-dkitchen/qr/${id}`);
}

const PESTANAS_SOPORTE = ['local', 'carta', 'estudio', 'diseno', 'landing', 'idiomas', 'promociones', 'sala', 'qr', 'legal'];


// ---------------------------------------------------------------------------
// P1.3 · Alta única en 4 pasos (Boceto aprobado 30/10 / Orden 31/10)
// ---------------------------------------------------------------------------
export type ResultadoAlta4Pasos = {
  ok: boolean;
  restauranteId?: string;
  urlPago?: string;
  correoEnviado?: boolean;
  resumenWhatsapp?: string;
  desglose?: LineaDesglose[];
  baseEuros?: number;
  ivaEuros?: number;
  totalHoyEuros?: number;
  recurrenteEuros?: number;
  intervaloMeses?: number;
  error?: string;
};

export type ProspectoResumenAlta = {
  id: string;
  nombre: string;
  zona: string;
  contacto: string | null;
  telefono: string | null;
  tieneDemo: boolean;
};

/** 0117: Contexto para abrir AltaUnicaModal (servicios habilitados del comercial + prospectos activos para traer datos y reutilizar su demo). */
export async function contextoAltaAction(): Promise<{
  serviciosPermitidos: string[];
  prospectos: ProspectoResumenAlta[];
  montajesCupo: number;
  montajesUsados: number;
}> {
  const jwt = await exigirAdmin();
  return comoCliente(jwt, async (c) => {
    const ctx = (
      await c.query<{ x: { rol_admin: string; cupo?: number; usados?: number; servicios_permitidos?: string[] } }>('SELECT dk.admin_alta_contexto() AS x')
    ).rows[0]?.x;
    const serviciosPermitidos = Array.isArray(ctx?.servicios_permitidos) && ctx.servicios_permitidos.length > 0
      ? ctx.servicios_permitidos
      : ['qr', 'signature', 'experience', 'auditoria'];
    const montajesCupo = Number(ctx?.cupo ?? 20);
    const montajesUsados = Number(ctx?.usados ?? 0);
    const lista = (
      await c.query<{ l: { id: string; nombre: string; zona: string; contacto?: string | null; telefono: string | null; estado: string; restaurante_id?: string | null }[] }>(
        'SELECT dk.prosp_lista(NULL, NULL) AS l'
      )
    ).rows[0]?.l ?? [];
    const prospectos: ProspectoResumenAlta[] = lista
      .filter((p) => !['cliente', 'descartado'].includes(p.estado))
      .slice(0, 80)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        zona: p.zona,
        contacto: p.contacto ?? null,
        telefono: p.telefono ?? null,
        tieneDemo: Boolean(p.restaurante_id),
      }));
    return { serviciosPermitidos, prospectos, montajesCupo, montajesUsados };
  }).catch(() => ({ serviciosPermitidos: ['qr', 'signature', 'experience', 'auditoria'], prospectos: [], montajesCupo: 20, montajesUsados: 0 }));
}

/** modo «previa»: valida y calcula en el servidor SIN crear nada (paso 4 «Revisa y envía» del boceto). */
export async function altaUnica4PasosAction(d: DatosAlta4Pasos, modo: 'previa' | 'crear' = 'crear'): Promise<ResultadoAlta4Pasos> {
  const jwt = await exigirAdmin();
  const email = String(d.email ?? '').trim().toLowerCase();
  const contacto = String(d.contacto ?? '').trim().slice(0, 80);
  const esPrueba = d.prueba === true;
  const nombreLocal = String(d.local ?? '').trim().replace(/^PRUEBA\s*·\s*/i, '');
  const local = (esPrueba ? `PRUEBA · ${nombreLocal}` : nombreLocal).slice(0, 80);
  const ciudad = String(d.ciudad ?? '').trim().slice(0, 80) || 'España';
  const direccion = String(d.direccion ?? '').trim().slice(0, 200);
  const telefono = String(d.telefono ?? '').trim().replace(/\s+/g, '');
  const prospectoId = d.prospectoId && UUID.test(d.prospectoId) ? d.prospectoId : null;

  // Comprobar rol de quien ejecuta en identidades
  // Rol y cupo desde la base con el JWT del admin (falla cerrado: sin contexto no hay alta).
  let ctxAlta: { rol_admin: string; cupo: number; usados: number; servicios_permitidos?: string[] };
  try {
    ctxAlta = await comoCliente(jwt, async (c) => (await c.query('SELECT dk.admin_alta_contexto() AS x')).rows[0].x);
    if (!ctxAlta || !Number.isFinite(Number(ctxAlta.cupo)) || !Number.isFinite(Number(ctxAlta.usados))) throw new Error('contexto');
  } catch {
    return { ok: false, error: 'No se pudo comprobar tu rol ni el cupo de montajes gratis. No se ha creado nada; inténtalo de nuevo.' };
  }
  const rolAdmin = ctxAlta.rol_admin === 'direccion' ? 'direccion' : 'comercial';
  if (esPrueba && rolAdmin !== 'direccion') return { ok: false, error: 'Los clientes de prueba son solo de Dirección.' };
  if (esPrueba && d.modoInicio !== 'pago') return { ok: false, error: 'Un cliente de prueba va siempre con enlace de pago (cupón del 100 %).' };

  // Leer estado de fundador si se solicita
  const esFundadorSolicitado = d.modalidadTarifa === 'fundador' || d.codigo?.trim().toUpperCase() === 'FUNDADOR';
  let ef: { abierto: boolean; quedan: number } | undefined;
  if (esFundadorSolicitado && (d.servicios.includes('qr') || d.servicios.includes('signature'))) {
    ef = (await estadoFundador().catch(() => null)) ?? undefined;
  }

  // Leer cupo de montajes gratis si se solicita
  let cupoInfo: { usados: number; cupo: number } | undefined;
  if (d.montajeGratis) {
    cupoInfo = { usados: Number(ctxAlta.usados), cupo: Number(ctxAlta.cupo) };
  }

  // 0112: palancas aprobadas por dirección para ESTE comercial y ESTE local (se consumen al crear).
  type Sol = { id: string; tipo: string; local: string; estado: string; comercial: string; detalle: Record<string, unknown>; decision: Record<string, unknown> | null };
  const aprobadas: Sol[] = rolAdmin === 'direccion' ? [] : await comoCliente(jwt, async (c) => (await c.query<{ j: Sol[] }>('SELECT dk.palancas_ver() AS j')).rows[0].j)
    .then((l) => l.filter((s) => s.estado === 'aprobada' && s.local.trim().toLowerCase() === nombreLocal.toLowerCase())).catch(() => [] as Sol[]);
  const val = (s: Sol | undefined, k: string) => { const v = Number((s?.decision ?? {})[k] ?? (s?.detalle ?? {})[k]); return Number.isFinite(v) ? v : undefined; };
  const apDesc = aprobadas.find((s) => s.tipo === 'descuento'), apMont = aprobadas.find((s) => s.tipo === 'montaje_gratis');
  const apPil = aprobadas.find((s) => s.tipo === 'experience_piloto'), apSig = aprobadas.find((s) => s.tipo === 'signature_fraccionado' || s.tipo === 'signature_financiado');

  // Validación y cálculo centralizado en src/lib/alta-unica.ts (R1 / R2)
  const calc = validarYCalcularAlta(d, {
    rolAdmin,
    estadoFundador: ef,
    cupoMontajesGratis: cupoInfo,
    aprobaciones: { descuentoMax: val(apDesc, 'pct'), montaje: !!apMont, pilotoPct: val(apPil, 'pct'), cuotas: val(apSig, 'cuotas') },
    serviciosPermitidos: Array.isArray(ctxAlta.servicios_permitidos) ? ctxAlta.servicios_permitidos : undefined,
  });

  if (!calc.ok) {
    return { ok: false, error: calc.error };
  }
  if (modo === 'previa') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: 'Revisa el correo del cliente.' };
    if (!local || !contacto) return { ok: false, error: 'Faltan el nombre del local o la persona de contacto.' };
    return { ok: true, desglose: calc.desglose, baseEuros: calc.baseEuros, ivaEuros: calc.ivaEuros, totalHoyEuros: calc.totalHoyEuros, recurrenteEuros: calc.recurrenteEuros, intervaloMeses: calc.intervaloMeses };
  }

  const baseHoyEuros = calc.baseEuros!;
  const ivaEuros = calc.ivaEuros!;
  const totalHoyEuros = calc.totalHoyEuros!;
  const recurrenteEuros = calc.recurrenteEuros!;
  const intervaloMeses = calc.intervaloMeses!;
  const desglose = calc.desglose!;
  const mesesGratisSignature = calc.mesesGratisSignature;
  const cuponSignature = calc.cuponSignature;
  const faseSignature = calc.faseSignature;
  const descCom = Number(d.descuentoComercialPct) || 0;

  // Si requiere cupón para Signature Fundador, asegurar su existencia en Stripe
  if (cuponSignature && d.servicios.includes('signature')) {
    const fs = FUNDADOR.signature;
    await asegurarCupon(cuponSignature, {
      nombre: `Fundador Signature ${fs.mensual} €/mes`,
      centimos: (BASE_OPERATIVA.mantenimiento.mensual - fs.mensual) * 100,
      meses: fs.meses,
    });
  }

  // B2.6: Resolver cuenta de Neon Auth; si ya existe y no se encuentra identidad en base de datos, ERROR (nada de randomUUID)
  let identidadId: string;
  try {
    identidadId = (await crearCuentaCliente({ email, nombre: contacto })).id;
  } catch {
    // dk_aprovisionamiento no puede leer identidades: un correo que ya tiene cuenta se rechaza (igual que crearClienteAction).
    return { ok: false, error: 'Ese correo ya tiene cuenta o Neon Auth no respondió. No se ha creado nada: usa otro correo o asigna el local desde su ficha.' };
  }

  // 4. Aprovisionamiento del cliente / restaurante (0117: si viene de Prospección con demo creada, reutiliza esa misma demo y su carta/fotos)
  const ref = 'alta-' + randomUUID();
  const planElegido = d.servicios.includes('qr') && esPlanQr(d.planQr) ? d.planQr : 'ampliado';
  const slug = slugBase(local);

  let restauranteId: string | undefined;
  if (prospectoId) {
    restauranteId = await comoCliente(jwt, async (c) => {
      const r = await c.query<{ id: string | null }>(
        'SELECT dk.admin_reutilizar_demo_prospecto($1, $2, $3, $4, $5, $6) AS id',
        [prospectoId, identidadId, email, contacto, planElegido, local],
      );
      return r.rows[0]?.id ?? undefined;
    }).catch(() => undefined);
  }

  if (!restauranteId) {
    const { rows } = await comoAprovisionamiento((c) =>
      c.query<{ restaurante_id: string }>(
        'SELECT * FROM dk.aprovisionar_cliente_qr($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [ref, identidadId, email, contacto, planElegido, local, slug, ref, ref]
      )
    );
    restauranteId = rows[0]?.restaurante_id;
  }
  if (!restauranteId) return { ok: false, error: 'No se pudo crear el cliente en la base de datos.' };
  // Las aprobaciones usadas quedan consumidas (una vez) y registradas para el embudo de dirección.
  const usadas: [Sol | undefined, boolean][] = [[apDesc, descCom > 5], [apMont, !!d.montajeGratis], [apPil, Number(d.pilotoPct) > 0], [apSig, Number(d.cuotasSignature) >= 2]];
  for (const [s, usada] of usadas) if (s && usada) await comoCliente(jwt, (c) => c.query('SELECT dk.palanca_consumir($1, $2)', [s.id, s.tipo])).catch((e) => console.error('Palanca no consumida', e));

  // Fijar comercial, ciudad, dirección y siguiente paso
  // y, si se aplicó, registrar el montaje gratis contra el cupo con bloqueo (todo o nada).
  // Falla cerrado: si el cupo está completo o algo falla, no se genera enlace de pago ni se regala nada.
  try {
    await comoCliente(jwt, (c) =>
      c.query('SELECT dk.admin_alta_completar($1, $2, $3, $4, $5, $6)', [
        restauranteId, ciudad, direccion || null, !!d.montajeGratis, d.origenMontaje ?? 'flyer', prospectoId,
      ])
    );
  } catch (e) {
    const msg = String((e as Error)?.message ?? '');
    const motivo = msg.includes('cupo completo')
      ? 'el cupo de montajes gratis ya está completo'
      : 'no se pudo registrar el montaje gratis ni los datos del comercial';
    return {
      ok: false,
      error: `El cliente se ha creado, pero ${motivo}. No se ha generado ningún enlace de pago: revisa su ficha antes de seguir.`,
    };
  }

  // 5. Manejo según Modo: Demo, Gratis o Enlace de Pago
  let urlPago = '';
  if (d.modoInicio === 'demo') {
    await marcarDemo(jwt, restauranteId, true);
    await regalarTodo(jwt, restauranteId, null);
  } else if (d.modoInicio === 'gratis') {
    const dias = Math.max(1, Math.min(120, Number(d.diasPrueba) || 15));
    await regalarTodo(jwt, restauranteId, dias);
  } else {
    // Modo Pago: Generar checkout de Stripe con desglose
    const notaCobro = [
      `Servicios: ${d.servicios.join(', ')}`,
      descCom > 0 ? `Descuento comercial: ${descCom}% (Motivo: ${d.motivoDescuento})` : null,
      d.montajeGratis ? 'Montaje gratis incluido' : null,
    ].filter(Boolean).join(' · ');

    // dk.admin_crear_enlace solo admite extras del catálogo (0030): Signature, Experience y Auditoría
    // van por sus proyectos (webhook, metadata «servicios»); la Carta QR va por el plan (fallo 01/11).
    const enlaceId = await crearEnlace(jwt, restauranteId, {
      plan: planElegido, // la base exige plan o extras en cada enlace (enlaces_pago_check)
      servicios: d.servicios.includes('qr') && (d.puestaAPunto || d.montajeGratis) ? ['setup_esencial'] : [],
      primer: Math.round(baseHoyEuros * 100),
      mensual: Math.round(recurrenteEuros * 100),
      nota: notaCobro,
    });

    // B2.5 & C3: Convención sin IVA + soporte de mesesGratis, cupon y cuotas de Signature
    const chk = await enCuentaDeRestaurante(restauranteId, () => crearCheckoutEnlaceAdmin({
      enlaceId,
      restauranteId,
      restauranteNombre: local,
      email,
      concepto: `${local} · ${d.servicios.map((s) => s.toUpperCase()).join(' + ')}`,
      primerCentimos: Math.round(baseHoyEuros * 100),
      mensualCentimos: Math.round(recurrenteEuros * 100),
      intervaloMeses,
      mesesGratis: mesesGratisSignature,
      cupon: cuponSignature,
      fase: faseSignature,
      origen: 'https://dkitchencorporate.es',
      prueba: esPrueba,
      metadata: { ...(calc.esFundadorQrValido ? { fundador_qr: '1' } : {}), ...(calc.reparto ? { reparto: textoReparto(calc.reparto) } : {}), plan: planElegido, servicios: d.servicios.filter((s) => ['qr', 'signature', 'experience', 'auditoria'].includes(s)).join(','), nombreContacto: contacto, ...(telefono ? { telefono } : {}) },
    }));

    urlPago = chk.url;
    await fijarUrlEnlace(jwt, enlaceId, urlPago);
  }

  // Generar mensaje de WhatsApp preformateado
  const lineasTxt = desglose.map((x) => `• ${x.concepto}: ${x.importeEuros >= 0 ? x.importeEuros + ' €' : x.importeEuros + ' €'}`).join('\n');
  const resumenWhatsapp =
    `¡Hola ${contacto}! Te comparto el resumen acordado para ${local}:\n\n` +
    lineasTxt +
    `\n\nTotal hoy (IVA incluido): ${totalHoyEuros} €` +
    (urlPago ? `\n\nPuedes activar tu servicio directamente aquí con tarjeta o Bizum:\n${urlPago}\n\nAl pagar, te llegará el acceso para crear tu contraseña y entrar a tu Admin.` : '');

  // Envío opcional de correo electrónico formal de propuesta
  let correoEnviado = false;
  if (d.enviarCorreo && urlPago) {
    correoEnviado = await enviarCorreoCliente(
      email,
      `Tu propuesta de servicios DKitchen · ${local}`,
      `<p style="margin:0 0 12px">Hola ${escaparHtml(contacto)},</p>
       <p style="margin:0 0 12px">Te enviamos el resumen de los servicios acordados para <strong>${escaparHtml(local)}</strong>:</p>
       <ul style="margin:0 0 16px;padding-left:20px">
         ${desglose.map((x) => `<li style="margin-bottom:6px">${escaparHtml(x.concepto)}: <strong>${x.importeEuros} €</strong></li>`).join('')}
       </ul>
       <p style="margin:0 0 16px;font-size:16px;font-weight:bold">Total hoy (con IVA): ${totalHoyEuros} €</p>
       <p style="margin:0 0 12px">Para activar tus servicios inmediatamente, pulsa en el botón:</p>`,
      { titulo: 'Activar servicios DKitchen', boton: { texto: 'Completar activación y pago', url: urlPago } }
    ).then(() => true).catch((err) => { console.error('No se pudo enviar el correo de propuesta:', err); return false; });
  }

  revalidatePath('/admin-dkitchen/qr');
  return {
    ok: true,
    restauranteId,
    urlPago,
    correoEnviado,
    resumenWhatsapp,
    desglose,
    baseEuros: baseHoyEuros,
    ivaEuros,
    totalHoyEuros,
  };
}

/** 0118: Acciones en lote para clientes / demos desde Central (dk.admin_lote_accion). */
export async function loteAccionClientesAction(datos: { ids: string[]; accion: string; valor?: string }) {
  const jwt = await exigirAdmin();
  if (!Array.isArray(datos.ids) || datos.ids.length === 0) {
    return { ok: false, afectados: 0, error: 'No hay elementos seleccionados.' };
  }
  const idsValidos = datos.ids.filter((id) => UUID.test(id));
  if (idsValidos.length === 0) {
    return { ok: false, afectados: 0, error: 'Identificadores no válidos.' };
  }
  try {
    const afectados = await comoCliente(jwt, async (c) => {
      const res = await c.query<{ n: number }>(
        'SELECT dk.admin_lote_accion($1, $2, $3, $4) AS n',
        ['restaurantes', idsValidos, datos.accion, datos.valor ?? null]
      );
      return res.rows[0]?.n ?? 0;
    });
    revalidatePath('/admin-dkitchen/qr');
    return { ok: true, afectados };
  } catch (err: any) {
    return { ok: false, afectados: 0, error: err.message || 'Error al ejecutar la acción en lote.' };
  }
}
