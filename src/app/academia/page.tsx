import type { Metadata } from 'next';
import Link from 'next/link';
import { exigirAcademia } from '@/lib/guard-admin';
import { comoCliente } from '@/lib/db';
import AcademiaInicio, { type EstadoAcademia } from '@/components/academia/AcademiaInicio';
import type { Dias, DatosDinero } from '@/components/academia/EntrenadorDiario';
import { miRuta, miLicencia } from '@/lib/licencia-cobro';
import { QR_MENU, BASE_OPERATIVA, EXPERIENCE, LICENCIA } from '@/lib/pricing-config';
import ArmazonAgencia from '@/components/socio/ArmazonAgencia';
import FirmaContrato from '@/components/academia/FirmaContrato';
import { GuiasMiAgencia, Novedades } from '@/components/academia/GuiasYNovedades';
import { firmarContratoAction } from './contrato-actions';
import { contratoDe } from '@/lib/contratos';
import { leccionesVista, DATOS_CALCULADORAS } from '@/lib/academia/lecciones';
import type { ContratoFirmado } from '@/lib/contrato-comercial';
import '../admin-dkitchen/central-viva.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Academia · DKitchen', robots: { index: false, follow: false } };

/**
 * Academia (0112, 01/11; desde el 09/12 enfocada a los licenciados de Agencia DKitchen, 0135-0136): app aparte. «En formación» solo ve esto; la base le
 * rechaza prospectar, dar altas y crear enlaces. Precios siempre de pricing-config (PRECIOS_TEXTO).
 */
export default async function Academia({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const jwt = await exigirAcademia();
  const sp = await searchParams;
  const [estado, contrato, ruta, licencia, diario] = await Promise.all([
    comoCliente(jwt, async (c) => (await c.query<{ j: EstadoAcademia }>('SELECT dk.academia_mi_estado() AS j')).rows[0].j),
    comoCliente(jwt, async (c) => (await c.query<{ j: ContratoFirmado }>('SELECT dk.comercial_mi_contrato() AS j')).rows[0].j).catch(() => null),
    miRuta(jwt).catch(() => null),
    miLicencia(jwt).catch(() => null),
    comoCliente(jwt, async (c) => (await c.query<{ j: Dias }>('SELECT dk.repaso_mio() AS j')).rows[0].j).catch(() => ({ completos: 0, racha: 0, hoy: 0 })),
  ]);
  const dinero: DatosDinero = {
    precios: { carta: QR_MENU.planes.basico.mensual, local: QR_MENU.planes.ampliado.mensual, sala: QR_MENU.planes.sala.mensual,
      signature: BASE_OPERATIVA.mantenimiento.tramos[0].cuota, experience: EXPERIENCE.tarifas.primeraVez.precio },
    reparto: LICENCIA.reparto,
    plan: licencia?.plan === 'pro' ? 'pro' : 'vitalicia',
  };
  const dir = estado.rol === 'direccion';
  // 0116: el comercial firma su contrato ANTES de formarse. Dirección puede ver la pantalla con ?vista=contrato.
  const firmar = (!dir && contrato && !contrato.firmado) || (dir && sp.vista === 'contrato');
  const c = contratoDe('comercial');
  // 10/12: el licenciado se forma dentro de Mi Agencia, con su mismo menú; el equipo de DKitchen la ve como siempre.
  const Marco = ({ children }: { children: React.ReactNode }) => estado.licenciado
    ? <ArmazonAgencia jwt={jwt}><div className="space-y-6">{children}</div></ArmazonAgencia>
    : <main className="central-viva min-h-screen bg-crema px-4 py-8 text-tinta sm:px-6 lg:px-10"><div className="mx-auto max-w-5xl space-y-6">{children}</div></main>;
  return (
    <Marco>
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-vino">{estado.licenciado ? 'Agencia DKitchen' : 'DKitchen'}</p>
            <h1 className="font-display text-4xl font-bold">Academia</h1>
          </div>
          {estado.licenciado
            ? null
            : estado.rol !== 'en_formacion' && <Link href="/admin-dkitchen/inicio" className="text-sm font-semibold text-vino">Volver a Central →</Link>}
        </header>
        {sp.firmado && <p className="rounded-2xl bg-exito/10 p-4 text-sm text-exito" role="status">Contrato firmado.{sp.correo === 'no' ? ' No se pudo enviar el PDF por correo: descárgalo con el botón de tu ruta.' : ' Te hemos enviado el PDF a tu correo.'} Empieza por la lección L1.</p>}
        {firmar
          ? <FirmaContrato contrato={{ titulo: c.titulo, version: c.version, fecha: c.fecha, partes: c.partes, clausulas: c.clausulas, anexo: c.anexo }} nombre={contrato?.nombre ?? ''} simulacion={!!contrato?.simulacion} error={sp.e} accion={firmarContratoAction} vistaPrevia={dir} />
          : <AcademiaInicio guias={estado.licenciado ? <GuiasMiAgencia /> : null} novedades={<Novedades />} estado={estado} lecciones={leccionesVista()} datos={DATOS_CALCULADORAS} ruta={ruta} diario={{ completos: diario.completos ?? 0, racha: diario.racha ?? 0, hoy: diario.hoy ?? 0 }} dinero={dinero}
              contrato={contrato ? { firmado: !!contrato.firmado, simulacion: !!contrato.simulacion, fecha: contrato.firmado_en ?? null } : null} />}
    </Marco>
  );
}
