import { notFound } from 'next/navigation';
import { exigirAdmin } from '@/lib/guard-admin';
import { fichaProspecto, comercialesCentral } from '@/lib/prospeccion';
import { muestraProspecto } from '@/lib/marcas-signature';
import CrmFicha from '@/components/prospeccion/CrmFicha';
import AppProspecto from '@/components/prospeccion/AppProspecto';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function FichaCentral({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string; app?: string }> }) {
  const jwt = await exigirAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [f, comerciales, muestra] = await Promise.all([fichaProspecto(jwt, id).catch(() => null), comercialesCentral(jwt), muestraProspecto(jwt, id).catch(() => null)]);
  if (!f) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 text-carbon sm:px-6 lg:px-10">
      <CrmFicha base="/admin-dkitchen/prospeccion" f={f} aviso={sp.e} ok={sp.ok} comerciales={comerciales}
        app={muestra && !f.no_contactar && <AppProspecto id={id} nombre={f.nombre} slugDemo={f.cliente_slug ?? null} ciudad={f.zona.split(/[·,(]| y comarca| capital/)[0].trim()} muestra={muestra} aviso={sp.app} />} />
    </div>
  );
}
