import QRCode from 'qrcode';
import { exigirSocio } from '@/lib/guard-admin';
import { fichaSocio, misClientes, ticketsDeMisClientes } from '@/lib/socio';
import { estadoFundador } from '@/lib/fundador';
import { nombrePlan } from '@/lib/pricing-config';
import { entrarPuestaAction, responderTicketSocioAction } from './actions';
import AltaLocal from '@/components/socio/AltaLocal';
import { miLicencia, miRuta } from '@/lib/licencia-cobro';
import PuestaEnMarcha from '@/components/socio/PuestaEnMarcha';

export const dynamic = 'force-dynamic';

const SITIO = process.env.NEXT_PUBLIC_SITE_URL || 'https://dkitchencorporate.es';
const tarjeta = 'rounded-[22px] border border-linea bg-white p-5';
const fecha = (s: string) => new Date(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const ESTADO: Record<string, string> = { activo: 'Activo', gracia: 'Pago pendiente', solo_lectura: 'Solo lectura', suspendido: 'Suspendido' };

/** Inicio del socio: su código y QR, sus clientes (puesta a punto) y sus tickets. */
export default async function SocioInicio({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const jwt = await exigirSocio();
  const { e, ok } = await searchParams;
  const [ficha, clientes, tickets, fundador, licencia, ruta] = await Promise.all([fichaSocio(jwt), misClientes(jwt), ticketsDeMisClientes(jwt), estadoFundador(), miLicencia(jwt), miRuta(jwt)]);
  // 0137: el licenciado sin cobro listo o sin certificado no ve ni altas, ni enlace, ni QR.
  const cerrado = !!ruta && !ruta.habilitada;
  if (!ficha) return <p className="text-sm text-niebla">No encontramos tu ficha de socio. Escribe a DKitchen.</p>;
  const enlaceQr = `${SITIO}/qr?v=${ficha.codigo}`;
  const enlaceFundador = `${SITIO}/fundador?v=${ficha.codigo}`;
  const qr = await QRCode.toDataURL(enlaceQr, { width: 360, margin: 1 });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Hola, {ficha.nombre.split(' ')[0]}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold md:text-4xl">Tus clientes</h1>
      </div>
      {cerrado && ruta ? <PuestaEnMarcha ruta={ruta} /> : <AltaLocal sitio={SITIO} codigo={ficha.codigo} cobro={licencia ? licencia.cobro_listo : null} />}

      {e === 'permiso' && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Ese local no es tuyo o su dueño te ha retirado el permiso de edición.</p>}

      {!cerrado && <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <section className={tarjeta}>
          <p className="text-xs text-niebla">Tu código de vendedor</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.12em]">{ficha.codigo}</p>
          <p className="mt-3 text-sm text-niebla">Cada alta que entre por tu enlace o tu QR (o con tu código escrito en el formulario) queda a tu nombre.</p>
          <div className="mt-4 space-y-2 text-sm">
            <p className="break-all"><span className="text-niebla">Carta QR: </span><a href={enlaceQr} className="font-medium underline underline-offset-2">{enlaceQr}</a></p>
            {fundador?.abierto && <p className="break-all"><span className="text-niebla">Fundador ({fundador.quedan} plazas): </span><a href={enlaceFundador} className="font-medium underline underline-offset-2">{enlaceFundador}</a></p>}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-sm">
            <div className="rounded-2xl bg-papel p-3"><p className="text-xs text-niebla">Altas</p><p className="text-2xl font-semibold tabular-nums">{ficha.altas}</p></div>
            <div className="rounded-2xl bg-papel p-3"><p className="text-xs text-niebla">De pago</p><p className="text-2xl font-semibold tabular-nums">{ficha.de_pago}</p></div>
          </div>
        </section>
        <section className={`${tarjeta} flex flex-col items-center justify-center`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR con tu código ${ficha.codigo}`} width={180} height={180} />
          <a href={qr} download={`dkitchen-qr-${ficha.codigo}.png`} className="mt-3 rounded-full bg-tinta px-4 py-2 text-xs font-semibold text-white">Descargar mi QR</a>
        </section>
      </div>}

      <section className={tarjeta}>
        <p className="text-sm font-semibold">Clientes ({clientes.length})</p>
        {clientes.length === 0 ? (
          <p className="mt-2 text-sm text-niebla">Aún no tienes ninguno. Cuando un local se dé de alta con tu código aparecerá aquí para que le hagas la puesta a punto.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linea">
            {clientes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="font-semibold">{c.nombre}{c.fundador && <span className="ml-2 rounded-full bg-oro/20 px-2 py-0.5 text-[11px] font-semibold text-tinta">Fundador</span>}</p>
                  <p className="text-xs text-niebla">
                    Plan {nombrePlan(c.plan)} · {c.en_prueba ? 'en prueba' : ESTADO[c.estado_acceso] ?? c.estado_acceso} · alta {fecha(c.alta_en)} · {c.productos} platos
                    {c.tickets_abiertos > 0 && <span className="font-semibold text-vino"> · {c.tickets_abiertos} ticket{c.tickets_abiertos > 1 ? 's' : ''} abierto{c.tickets_abiertos > 1 ? 's' : ''}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`/m/${c.slug}`} target="_blank" rel="noopener" className="rounded-full border border-linea-fuerte px-3.5 py-2 text-xs font-semibold hover:bg-papel">Ver carta</a>
                  {c.puede_editar ? (
                    <form action={entrarPuestaAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="rounded-full bg-vino px-4 py-2 text-xs font-semibold text-white">Puesta a punto</button>
                    </form>
                  ) : (
                    <span className="rounded-full bg-papel px-3 py-2 text-xs text-niebla">Sin permiso del dueño</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="tickets" className={tarjeta}>
        <p className="text-sm font-semibold">Tickets de tus clientes</p>
        {e === 'ticket' && <p role="alert" className="mt-2 rounded-xl bg-vino/10 px-3 py-2 text-sm text-vino">No se pudo enviar la respuesta. Revisa el texto (máximo 4.000 caracteres) y vuelve a intentarlo.</p>}
        {ok === 'ticket' && <p role="status" className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Respuesta enviada: tu cliente la tiene en su Admin y en su correo.</p>}
        {tickets.length === 0 ? (
          <p className="mt-2 text-sm text-niebla">Ninguno. {licencia ? 'Cuando un cliente tuyo pida ayuda y el asistente no lo resuelva, el ticket llega aquí y lo respondes tú (DKitchen también lo ve por si necesitas apoyo técnico).' : 'Los responde DKitchen; aquí los ves para estar al tanto.'}</p>
        ) : (
          <ul className="mt-3 divide-y divide-linea text-sm">
            {tickets.map((t) => (
              <li key={t.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0"><span className="font-medium">{t.restaurante}</span> <span className="text-niebla">· {t.asunto}</span></span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${t.estado === 'abierto' ? 'bg-vino/10 text-vino' : 'bg-papel text-niebla'}`}>{t.estado} · {fecha(t.creado_en)}</span>
                </div>
                {licencia && (
                  <details className="mt-2" open={t.estado === 'abierto'}>
                    <summary className="cursor-pointer text-xs font-semibold text-vino">{t.estado === 'abierto' ? 'Leer y responder' : 'Ver conversación'}</summary>
                    <p className="mt-2 whitespace-pre-wrap rounded-xl bg-papel px-3 py-2 text-niebla">{t.mensaje}</p>
                    {t.respuesta && <p className="mt-2 whitespace-pre-wrap rounded-xl border-l-2 border-vino bg-crema px-3 py-2">{t.respuesta}</p>}
                    {t.estado !== 'cerrado' && (
                      <form action={responderTicketSocioAction} className="mt-2 space-y-2">
                        <input type="hidden" name="ticketId" value={t.id} />
                        <textarea name="respuesta" required maxLength={4000} rows={3} placeholder="Tu respuesta al cliente" className="w-full rounded-xl border border-linea px-3 py-2 text-sm" />
                        <div className="flex flex-wrap items-center gap-3">
                          <button className="rounded-full bg-vino px-4 py-2 text-sm font-semibold text-white">Enviar respuesta</button>
                          <label className="flex items-center gap-2 text-xs text-niebla"><input type="checkbox" name="cerrar" /> Dar el ticket por resuelto</label>
                        </div>
                      </form>
                    )}
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
