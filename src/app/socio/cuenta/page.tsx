import Link from 'next/link';
import { exigirSocio } from '@/lib/guard-admin';
import { miLicenciaVista, miRuta } from '@/lib/licencia-cobro';
import { URL_PRINCIPAL } from '@/lib/puertas';
import { identidadActual } from '@/lib/sesion';
import { CerrarSesion } from '@/components/socio/MenuSocio';
import { Icono } from '@/components/panel/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi cuenta · Mi Agencia', robots: { index: false, follow: false } };

const tarjeta = 'rounded-[24px] border border-linea bg-white p-5 sm:p-6';
const fecha = (s: string) => new Date(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });

function Dato({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3"><dt className="text-sm text-pizarra">{nombre}</dt><dd className="min-w-0 break-words text-[15px] font-medium">{children}</dd></div>;
}

function Fila({ href, icono, titulo, texto, fuera }: { href: string; icono: string; titulo: string; texto: string; fuera?: boolean }) {
  const dentro = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-crema text-vino ring-1 ring-linea"><Icono n={icono} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{titulo}</span><span className="block text-sm text-pizarra">{texto}</span></span>
      <Icono n={fuera ? 'externo' : 'flecha'} className="h-4 w-4 shrink-0 text-pizarra" />
    </>
  );
  const clase = 'flex min-h-[64px] items-center gap-3.5 rounded-2xl px-2 py-2.5 transition-colors hover:bg-crema';
  return <li>{fuera ? <a href={href} target="_blank" rel="noopener" className={clase}>{dentro}</a> : <Link href={href} className={clase}>{dentro}</Link>}</li>;
}

/** Mi cuenta (10/12/2026): quién es, qué licencia tiene, su seguridad, sus documentos y la salida. */
export default async function MiCuenta() {
  const jwt = await exigirSocio();
  const [yo, lic, ruta] = await Promise.all([identidadActual().catch(() => null), miLicenciaVista(jwt), miRuta(jwt).catch(() => null)]);
  const enGarantia = !!lic && new Date(lic.garantia_hasta) > new Date();
  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-noche font-display text-2xl font-semibold text-oro">{(yo?.nombre || yo?.email || 'A').slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold">Mi cuenta</h1>
          <p className="truncate text-sm text-pizarra">{yo?.email}</p>
        </div>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className={tarjeta}>
          <h2 className="font-display text-xl font-semibold">Tu licencia</h2>
          <dl className="mt-2 divide-y divide-linea">
            <Dato nombre="Nombre">{yo?.nombre ?? '–'}</Dato>
            {lic && <Dato nombre="Licencia">{lic.plan === 'pro' ? 'Mensual Pro' : 'Vitalicia'}</Dato>}
            {lic && <Dato nombre="Estado">{ruta?.suspendida ? 'Suspendida' : ruta?.habilitada ? 'Activa, con altas abiertas' : 'Activa, en puesta en marcha'}</Dato>}
            {lic && <Dato nombre="Tu código"><span className="font-mono tracking-[0.08em]">{lic.codigo}</span></Dato>}
            {lic && <Dato nombre="Desde">{fecha(lic.pagado_en)}</Dato>}
            {lic && enGarantia && <Dato nombre="Garantía de devolución">Hasta el {fecha(lic.garantia_hasta)}</Dato>}
          </dl>
        </section>

        <section className={tarjeta}>
          <h2 className="font-display text-xl font-semibold">Seguridad</h2>
          <ul className="mt-4 grid gap-4 text-[15px]">
            <li className="flex gap-3"><span className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-exito text-white"><Icono n="check" className="h-4 w-4" /></span><span><span className="font-semibold">Verificación en dos pasos activa</span><span className="block text-sm text-pizarra">Te pedimos el código de tu móvil al entrar.</span></span></li>
            <li className="flex gap-3"><span className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-crema text-vino ring-1 ring-linea"><Icono n="candado" className="h-3.5 w-3.5" /></span><span><span className="font-semibold">Cambiar tu contraseña</span><span className="block text-sm text-pizarra">Cierra sesión y, en la entrada, pulsa «¿Olvidaste tu contraseña?». Te llega un enlace al correo.</span></span></li>
          </ul>
          <CerrarSesion className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full px-6 text-sm font-semibold text-vino ring-1 ring-vino/30 transition-colors hover:bg-vino/5 sm:w-auto" />
        </section>

        <section className={tarjeta}>
          <h2 className="font-display text-xl font-semibold">Documentos y condiciones</h2>
          <ul className="-mx-2 mt-3 grid gap-0.5">
            <Fila href="/socio/cobro#documentos" icono="documento" titulo="Mi contrato y mis facturas" texto="Lo que has firmado y pagado con DKitchen." />
            <Fila href="/socio/cobro#fiscal" icono="cuenta" titulo="Mis datos fiscales" texto="Los que salen en los contratos de tus clientes." />
            <Fila href="/socio/compromisos" icono="check" titulo="Mis compromisos" texto="Las normas de la licencia." />
            <Fila href={`${URL_PRINCIPAL}/terms`} icono="documento" titulo="Términos y condiciones" texto="Las condiciones generales de DKitchen." fuera />
            <Fila href={`${URL_PRINCIPAL}/privacy`} icono="candado" titulo="Privacidad" texto="Qué datos guardamos y para qué." fuera />
          </ul>
        </section>

        <section className={tarjeta}>
          <h2 className="font-display text-xl font-semibold">¿Necesitas ayuda?</h2>
          <ul className="-mx-2 mt-3 grid gap-0.5">
            <Fila href="/socio/soporte" icono="ayuda" titulo="Soporte" texto="Tu asistente responde al momento sobre tu licencia y tu cobro." />
            <Fila href="/socio/buzon" icono="buzon" titulo="Buzón" texto="Escribe a DKitchen: fallos, ideas o casos especiales." />
            <Fila href="/academia" icono="academia" titulo="Academia" texto="Lecciones, tests y entrenador de ventas." />
          </ul>
        </section>
      </div>
    </div>
  );
}
