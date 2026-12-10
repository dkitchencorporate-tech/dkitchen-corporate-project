import { cookies } from 'next/headers';
import MenuSocio from '@/components/socio/MenuSocio';
import { agenciaHoy } from '@/lib/agencia';
import { miLicenciaVista, miRuta } from '@/lib/licencia-cobro';
import { pasosDeLaRuta } from '@/lib/puesta-en-marcha';
import { URL_PRINCIPAL } from '@/lib/puertas';
import { identidadActual } from '@/lib/sesion';
import '@/app/admin-dkitchen/central-viva.css';

/**
 * Armazón de Mi Agencia (10/12/2026): menú lateral + contenido. Lo usan /socio y la Academia del licenciado,
 * para que formarse no le saque de su agencia. La sesión se exige antes, en cada puerta.
 */
export default async function ArmazonAgencia({ jwt, children }: { jwt: string; children: React.ReactNode }) {
  const [yo, ruta, licencia, dia, galletas] = await Promise.all([
    identidadActual().catch(() => null),
    miRuta(jwt).catch(() => null),
    miLicenciaVista(jwt),
    agenciaHoy(jwt).catch(() => null),
    cookies(),
  ]);
  const cerrado = !!ruta && !ruta.habilitada;
  const pasos = cerrado && ruta ? pasosDeLaRuta(ruta) : null;
  return (
    <div className="central-viva min-h-[100dvh] bg-crema text-carbon lg:flex">
      <MenuSocio datos={{
        cuenta: { nombre: yo?.nombre || 'Licenciado', email: yo?.email ?? '' },
        licencia: licencia ? `Licencia ${licencia.plan === 'pro' ? 'mensual Pro' : 'vitalicia'}` : null,
        cerrado,
        marcha: pasos ? { hechos: pasos.filter((p) => p.ok).length, total: pasos.length } : null,
        avisos: dia ? { '/socio': dia.tickets, '/socio/tareas': dia.tareas.length } : {},
        web: URL_PRINCIPAL,
        plegado: galletas.get('dk_menu_agencia')?.value === '1',
      }} />
      <main data-cv-main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">{children}</div>
      </main>
    </div>
  );
}
