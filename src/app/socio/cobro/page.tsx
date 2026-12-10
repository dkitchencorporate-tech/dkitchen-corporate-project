import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { caraDeSuStripe, comprobarVuelta, miLicencia, rutaSiBloqueada } from '@/lib/licencia-cobro';
import { SiguientePaso } from '@/components/socio/PuestaEnMarcha';
import { LICENCIA } from '@/lib/pricing-config';
import { calcularMes, NOMBRE_CATEGORIA, porcentajeTarifa, type Categoria } from '@/lib/tarifa-uso';
import { conectarExistenteAction, conectarStripeAction, domiciliarTarjetaAction, guardarFiscalAction, pedirPasarelaAction, probarCobroAction } from './actions';
import { comoCliente } from '@/lib/db';
import { documentosDelCliente } from '@/lib/documentos-cliente';

export const dynamic = 'force-dynamic';

const eur = (c: number) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const mesNombre = (p: string) => new Date(`${p.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
const ERRORES: Record<string, string> = {
  licencia: 'Tu licencia no está activa. Escríbenos y lo revisamos.',
  stripe: 'Stripe no ha podido abrir el alta ahora mismo. Vuelve a intentarlo en unos minutos.',
  tarjeta: 'No se pudo abrir la domiciliación. Vuelve a intentarlo en unos minutos.',
  cliente: 'No encontramos el pago de tu licencia. Escríbenos y lo resolvemos.',
  pasarela: 'No se pudo enviar la solicitud. Revisa los datos y vuelve a intentarlo.',
  muchas: 'Ya tienes solicitudes pendientes: te respondemos antes de abrir otra.',
  sincobro: 'La prueba se cobra en tu Stripe, así que primero termina tu alta allí.',
  prueba: 'No se pudo preparar la prueba de cobro. Vuelve a intentarlo en unos minutos.',
  cancelado: 'Has cancelado la conexión en Stripe. Puedes volver a intentarlo cuando quieras.',
  otra: 'Ya tenías empezada otra cuenta de Stripe en Mi Agencia. Escríbenos y la cambiamos.',
  fiscal: 'No se han guardado tus datos fiscales.',
};
type Fiscal = { nombre: string | null; nif: string | null; domicilio: string | null; en: string | null };
const ESTADO_LIQ: Record<string, string> = { calculada: 'Calculada', sin_tarifa: 'Sin tarifa', facturada: 'Facturada · cargo en curso', pagada: 'Pagada', impagada: 'Pendiente de pago', error: 'En revisión' };
const PASARELA: Record<string, string> = { sumup: 'SumUp', revolut: 'Revolut Business', kungfupay: 'KungfuPay', otra: 'Otra' };

/**
 * «Cobro» en la Central del licenciado (0136 · contrato de licencia v3):
 * 1) su pasarela (su Stripe, a su nombre), 2) la tarjeta para la tarifa de uso, 3) el detalle mensual
 * de la tarifa (5.3: «el Licenciado ve el detalle en todo momento») y 4) solicitar otra pasarela.
 */
export default async function CobroLicenciado({ searchParams }: { searchParams: Promise<{ vuelta?: string; reintentar?: string; tarjeta?: string; e?: string; m?: string; ok?: string; prueba?: string }> }) {
  const sp = await searchParams;
  const jwt = await exigirSocio();
  if (sp.vuelta || sp.reintentar || sp.tarjeta) await comprobarVuelta(jwt, sp.tarjeta).catch((e) => console.error('Cobro: comprobación al volver', e));
  const lic = await miLicencia(jwt);

  if (!lic) {
    return (
      <div className="rounded-[22px] border border-linea bg-white p-6">
        <h1 className="text-xl font-bold">Cobro</h1>
        <p className="mt-2 text-sm text-pizarra">Esta sección es para quien tiene la licencia de Agencia DKitchen. Si acabas de pagarla y no la ves, cierra sesión y vuelve a entrar; si sigue igual, escríbenos.</p>
      </div>
    );
  }

  const fiscal = await comoCliente(jwt, async (q) => (await q.query<{ f: Fiscal | null }>('SELECT dk.licencia_fiscal_mia() AS f')).rows[0]?.f ?? null).catch(() => null);
  const docs = lic.stripe_cliente ? await documentosDelCliente(lic.stripe_cliente).catch((e) => { console.error('Cobro: documentos', e); return null; }) : [];
  const bloqueo = await rutaSiBloqueada(jwt).catch(() => null);
  const plan = lic.plan;
  const esteMes = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 7);
  const enCurso = lic.stripe_cuenta && lic.cobro_listo ? await calcularMes(lic.stripe_cuenta, plan, esteMes).catch(() => null) : null;
  const cara = lic.stripe_cuenta && lic.cobro_listo ? await caraDeSuStripe(lic.stripe_cuenta) : null;
  const paso = !lic.stripe_cuenta ? 0 : !lic.cobro_listo ? 1 : 2;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Cobras tú, con tu pasarela y a tu nombre</h1>
        <p className="mt-2 max-w-2xl text-sm text-pizarra">Tus clientes te pagan a ti: el dinero entra en tu cuenta y la factura sale con tus datos. DKitchen nunca toca ese dinero; cada mes te factura solo la tarifa de uso de la Plataforma sobre lo que hayas cobrado. Y lo que cada restaurante vende a sus clientes lo cobra él, en su propia pasarela: tú nunca cobras por un restaurante.</p>
      </div>

      {bloqueo && <SiguientePaso ruta={bloqueo} aqui={['cobro', 'fiscal']} />}

      {sp.e && ERRORES[sp.e] && <p role="alert" className="rounded-2xl bg-vino/10 px-4 py-3 text-sm font-medium text-vino">{ERRORES[sp.e]}{sp.m ? ` ${sp.m.slice(0, 160)}.` : ''}</p>}
      {sp.ok === 'fiscal' && <p role="status" className="rounded-2xl bg-exito/15 px-4 py-3 text-sm font-medium text-tinta">Datos fiscales guardados. Ya salen como proveedor en los contratos de tus clientes y en tu contrato de licencia.</p>}
      {sp.prueba && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{lic.prueba_cobro_en ? 'Prueba de cobro correcta: el euro ha entrado en tu Stripe, con tu factura.' : 'Pago hecho. Stripe tarda unos segundos en avisarnos: recarga la página y verás la prueba marcada.'}</p>}
      {sp.ok === 'pasarela' && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">Solicitud enviada. Te respondemos por correo y la verás aquí abajo.</p>}

      {/* 1 · Pasarela */}
      <section className="rounded-[22px] border border-tinta bg-noche p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-oro">1 · Tu pasarela de cobro (Stripe)</p>
            <h2 className="mt-1 text-lg font-bold">{paso === 2 ? 'Cobro activo: tus altas se cobran en tu Stripe' : paso === 1 ? 'Ya casi: termina tu alta en Stripe' : 'Activa tu Stripe para empezar a cobrar'}</h2>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${paso === 2 ? 'bg-emerald-400/20 text-emerald-200' : 'bg-oro/20 text-oro'}`}>{paso === 2 ? 'Activo' : paso === 1 ? 'A medias' : 'Sin conectar'}</span>
        </div>
        {paso < 2 ? (
          <>
            <ol className="mt-4 space-y-2 text-sm text-white/75">
              <li>1. Pulsa el botón: se abre Stripe con tu correo ya puesto.</li>
              <li>2. Rellena tus datos (DNI o NIE, IBAN de tu cuenta y actividad). Tus credenciales son tuyas: DKitchen no las ve ni las guarda.</li>
              <li>3. Al terminar, Stripe te devuelve aquí y verás «Activo». Si Stripe pide revisar algo, te avisa por correo.</li>
            </ol>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <form action={conectarStripeAction}>
                <button className="rounded-full bg-vino px-5 py-3 text-sm font-semibold text-white">{paso === 1 ? 'Continuar mi alta en Stripe' : 'Crear mi cuenta de Stripe'}</button>
              </form>
              {paso === 0 && process.env.STRIPE_CONNECT_CLIENT_ID && (
                <form action={conectarExistenteAction}>
                  <button className="rounded-full px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/30 hover:ring-white/60">Ya tengo cuenta de Stripe: conectarla</button>
                </form>
              )}
            </div>
            <p className="mt-3 text-xs text-white/50">Cuando esté activo, las altas con tu código se cobran a tu nombre. Lo ideal es dejarlo listo antes de tu primera visita.</p>
          </>
        ) : (
          <div className="mt-4 space-y-2 text-sm text-white/75">
            <p>Las altas con tu código (Carta QR, Signature, marcas de comida a domicilio, Experience y Auditoría) se cobran en tu cuenta, y las cuotas de esos locales también.</p>
            <p>Ves tus cobros, facturas y transferencias en tu propio panel de Stripe. <strong className="text-white">Revolut Pay</strong>, Apple Pay o Google Pay se activan allí: Ajustes → Métodos de pago. Los que actives aparecen solos en el pago de tus clientes.</p>
            {cara && (
              <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <p className="font-semibold text-white">Así te ve tu cliente al pagar</p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                  {([['Nombre en la factura', cara.nombre], ['En el extracto del banco', cara.concepto], ['Web', cara.web?.replace(/^https?:\/\//, '').replace(/\/$/, '') ?? null]] as const).map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-xs text-white/50">{k}</dt>
                      <dd className={`mt-0.5 break-words font-semibold ${v ? 'text-white' : 'text-oro'}`}>{v ?? 'Sin rellenar'}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-white/65">Si conectaste una cuenta que ya tenías, puede salir el nombre de otro negocio. Revísalo antes de tu prueba: lo cambias en Stripe, en los datos públicos de tu empresa.{cara.telefono || cara.correo ? '' : ' Añade también un teléfono o un correo de atención.'}</p>
                {cara.manual && <p className="mt-2 text-white/65"><strong className="text-white">Tus transferencias son manuales:</strong> el dinero se queda en Stripe hasta que lo pides tú. Si lo quieres en tu banco sin hacer nada, ponlas automáticas en Stripe, en el calendario de transferencias.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href="https://dashboard.stripe.com/settings/business-details" target="_blank" rel="noopener noreferrer" className="rounded-full px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:ring-white/50">Cambiar mis datos públicos</a>
                  {cara.manual && <a href="https://dashboard.stripe.com/settings/payouts" target="_blank" rel="noopener noreferrer" className="rounded-full px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:ring-white/50">Calendario de transferencias</a>}
                </div>
              </div>
            )}
            <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <p className="font-semibold text-white">{lic.prueba_cobro_en ? '✓ Prueba de cobro hecha' : 'Haz tu prueba de cobro de 1 €'}</p>
              <p className="mt-1 text-white/65">{lic.prueba_cobro_en
                ? `Hecha el ${new Date(lic.prueba_cobro_en).toLocaleDateString('es-ES')}. Tu pasarela cobra a tu nombre y Mi Agencia lo ve al momento.`
                : 'Pagas 1 € (IVA incluido) con tu tarjeta en la misma página de pago que verán tus clientes. Entra en tu Stripe, con tu factura, y aquí queda marcado. No cuenta para la tarifa de uso y puedes devolvértelo desde tu Stripe.'}</p>
              {!lic.prueba_cobro_en && <form action={probarCobroAction} className="mt-3"><button className="rounded-full bg-vino px-4 py-2.5 text-sm font-semibold text-white">Probar mi cobro (1 €)</button></form>}
            </div>
            <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="mt-2 inline-block rounded-full px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:ring-white/50">Abrir mi panel de Stripe</a>
          </div>
        )}
      </section>

      {/* 2 · Datos fiscales (0140): proveedor en los contratos automáticos */}
      <section id="fiscal" className="scroll-mt-24 rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">2 · Tus datos fiscales</p>
        <h2 className="mt-1 text-lg font-bold">{fiscal?.en ? 'Datos fiscales guardados' : 'Rellena tus datos fiscales'}</h2>
        <p className="mt-2 max-w-2xl text-sm text-pizarra">
          Cada vez que un cliente paga un alta tuya, la Plataforma genera su contrato al momento. En ese contrato el proveedor eres tú:
          salen estos datos, tal cual. Son necesarios para tu primera alta. Si cambian (por ejemplo, pasas de autónomo a sociedad), actualízalos aquí;
          los contratos nuevos saldrán con los datos nuevos.
        </p>
        <form action={guardarFiscalAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Nombre completo o razón social
            <input name="nombre" required minLength={2} maxLength={120} defaultValue={fiscal?.nombre ?? ''} autoComplete="organization" placeholder="Como figura en Hacienda" className="mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm" />
          </label>
          <label className="text-sm font-medium">NIF, NIE o CIF
            <input name="nif" required maxLength={12} defaultValue={fiscal?.nif ?? ''} placeholder="12345678Z" className="mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm uppercase" />
          </label>
          <label className="text-sm font-medium">Domicilio fiscal
            <input name="domicilio" required minLength={8} maxLength={200} defaultValue={fiscal?.domicilio ?? ''} autoComplete="street-address" placeholder="Calle, número, CP y localidad" className="mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm" />
          </label>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <button className="rounded-full bg-carbon px-5 py-3 text-sm font-semibold text-white">{fiscal?.en ? 'Actualizar mis datos' : 'Guardar mis datos fiscales'}</button>
            {fiscal?.en && <span className="text-xs text-pizarra">Guardados el {new Date(fiscal.en).toLocaleDateString('es-ES')}.</span>}
          </div>
        </form>
      </section>

      {/* 2 · Tarjeta para la tarifa */}
      <section className="rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">3 · Tarjeta para tu tarifa de uso</p>
        <h2 className="mt-1 text-lg font-bold">{lic.tarjeta_lista ? 'Tarjeta domiciliada' : 'Domicilia una tarjeta'}</h2>
        <p className="mt-2 text-sm text-pizarra">Entre el día 1 y el 5 de cada mes te llega la factura de la tarifa de uso del mes anterior y se carga sola en esta tarjeta (cláusula 5.3 de tu contrato). {plan === 'pro' ? 'Con la licencia Pro usamos la misma tarjeta de tu cuota si no eliges otra.' : ''}</p>
        <form action={domiciliarTarjetaAction} className="mt-4">
          <button className="rounded-full bg-carbon px-5 py-3 text-sm font-semibold text-white">{lic.tarjeta_lista ? 'Cambiar la tarjeta' : 'Domiciliar mi tarjeta'}</button>
        </form>
      </section>

      {/* 3 · Tarifa de uso */}
      <section className="rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">4 · Tu tarifa de uso</p>
        <h2 className="mt-1 text-lg font-bold">Lo que te quedas y lo que se factura</h2>
        {/* En el móvil, una ficha por producto: la tabla de 4 columnas se cortaba (captura de Alex, 10/12) */}
        <ul className="mt-4 divide-y divide-linea border-y border-linea sm:hidden">
          {(Object.keys(NOMBRE_CATEGORIA) as Categoria[]).map((c) => (
            <li key={c} className="py-3 text-sm">
              <p className="font-medium">{NOMBRE_CATEGORIA[c]}</p>
              <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-pizarra"><span>Te quedas <strong className="text-tinta">{LICENCIA.reparto[plan][c]} %</strong></span><span>Tarifa <strong className="text-tinta">{porcentajeTarifa(plan, c)} %</strong></span></p>
              {enCurso && <p className="mt-1 text-xs text-pizarra">Este mes, sin IVA: {eur(enCurso.porCategoria[c].base)} cobrado · {eur(enCurso.porCategoria[c].tarifa)} de tarifa</p>}
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden sm:block">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-pizarra"><tr><th className="py-2 pr-3">Producto</th><th className="py-2 pr-3 whitespace-nowrap">Te quedas</th><th className="py-2 pr-3">Tarifa</th>{enCurso && <th className="py-2">Este mes (sin IVA)</th>}</tr></thead>
            <tbody>
              {(Object.keys(NOMBRE_CATEGORIA) as Categoria[]).map((c) => (
                <tr key={c} className="border-t border-linea">
                  <td className="py-2.5 pr-3 font-medium">{NOMBRE_CATEGORIA[c]}</td>
                  <td className="py-2.5 pr-3">{LICENCIA.reparto[plan][c]} %</td>
                  <td className="py-2.5 pr-3">{porcentajeTarifa(plan, c)} %</td>
                  {enCurso && <td className="py-2.5">{eur(enCurso.porCategoria[c].base)} cobrado · {eur(enCurso.porCategoria[c].tarifa)} de tarifa</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-pizarra">Sobre lo cobrado sin IVA y antes de las comisiones de tu pasarela. Lo que un cliente no te paga no genera tarifa, y los 2 meses incluidos de Signature tampoco (cláusulas 5.1, 5.2 y 5.4). La tarifa se factura con IVA.</p>
        {enCurso && <p className="mt-3 rounded-2xl bg-crema px-4 py-3 text-sm">Este mes llevas <strong>{eur(enCurso.base)}</strong> cobrados de productos DKitchen: te quedas <strong>{eur(enCurso.base - enCurso.tarifa)}</strong> y la tarifa estimada es <strong>{eur(enCurso.tarifa)}</strong> + IVA.</p>}
        <h3 className="mt-6 text-sm font-semibold">Liquidaciones</h3>
        {lic.liquidaciones.length === 0 ? (
          <p className="mt-2 text-sm text-pizarra">Aún no hay ninguna. La primera llega entre el 1 y el 5 del mes siguiente a tu primer cobro.</p>
        ) : (
          <ul className="mt-2 divide-y divide-linea">
            {lic.liquidaciones.map((q) => (
              <li key={q.periodo} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium capitalize">{mesNombre(q.periodo)}</span>
                <span className="text-pizarra">{eur(q.base)} cobrado · tarifa {eur(q.tarifa)} + IVA</span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${q.estado === 'pagada' ? 'bg-emerald-50 text-emerald-800' : q.estado === 'impagada' ? 'bg-vino/10 text-vino' : 'bg-papel text-carbon'}`}>{ESTADO_LIQ[q.estado] ?? q.estado}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4 · Otra pasarela */}
      <section className="rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">5 · ¿Quieres cobrar también con otra pasarela?</p>
        <p className="mt-2 text-sm text-pizarra">Stripe es la pasarela que la Plataforma conecta sola. Si además quieres cobrar con SumUp, Revolut Business u otra a tu nombre, pídelo aquí: dirección lo revisa y te responde. Si se aprueba, lo que cobres por ella se suma a tu liquidación mensual. Revolut Pay no hace falta pedirlo: se activa dentro de tu Stripe.</p>
        <form action={pedirPasarelaAction} className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
          <label className="text-sm font-medium">Pasarela
            <select name="pasarela" required className="mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm">
              <option value="sumup">SumUp</option>
              <option value="revolut">Revolut Business</option>
              <option value="otra">Otra</option>
            </select>
          </label>
          <label className="text-sm font-medium">Para qué la quieres (opcional)
            <input name="detalle" maxLength={600} placeholder="Ej.: cobrar con datáfono" className="mt-1 w-full rounded-xl border border-linea px-3 py-2.5 text-sm" />
          </label>
          <button className="rounded-full bg-carbon px-5 py-3 text-sm font-semibold text-white">Enviar solicitud</button>
        </form>
        {lic.pasarelas.length > 0 && (
          <ul className="mt-4 divide-y divide-linea text-sm">
            {lic.pasarelas.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-medium">{PASARELA[p.pasarela] ?? p.pasarela}</span>
                <span className="text-pizarra">{new Date(p.creado_en).toLocaleDateString('es-ES')}</span>
                <span className="rounded-full bg-papel px-3 py-1 text-xs font-semibold">{p.estado === 'pendiente' ? 'Pendiente' : p.estado === 'aprobada' ? 'Aprobada' : 'No aprobada'}</span>
                {p.respuesta && <span className="w-full text-xs text-pizarra">{p.respuesta}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 6 · Su contrato y sus facturas con DKitchen (10/12) */}
      <section id="documentos" className="scroll-mt-24 rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">6 · Tu contrato y tus facturas</p>
        <p className="mt-2 text-sm text-pizarra">Lo que DKitchen te ha facturado y tu contrato de licencia. Al guardar tus datos fiscales, tu contrato se completa con ellos.</p>
        {!docs ? (
          <p className="mt-3 text-sm text-pizarra">Ahora mismo no se pueden cargar. Recarga la página en un minuto.</p>
        ) : docs.length === 0 ? (
          <p className="mt-3 text-sm text-pizarra">Aún no hay ninguna factura.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linea text-sm">
            {docs.map((d) => (
              <li key={d.factura} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span><span className="font-medium">{d.total}</span> <span className="text-pizarra">· {d.fecha} · {d.numero}</span></span>
                <span className="flex flex-wrap gap-2">
                  {d.contrato && <a href={d.contrato} target="_blank" rel="noopener" className="rounded-full bg-carbon px-4 py-2 text-xs font-semibold text-white">Ver mi contrato</a>}
                  {d.pdf && <a href={d.pdf} className="rounded-full px-4 py-2 text-xs font-semibold ring-1 ring-linea hover:ring-vino">Descargar factura</a>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-pizarra">¿Dudas? Lo tienes paso a paso en la <Link href="/academia" className="font-semibold text-vino underline">Academia</Link>, lección 1 «Tu licencia, Mi Agencia y tu cobro».</p>
    </div>
  );
}
