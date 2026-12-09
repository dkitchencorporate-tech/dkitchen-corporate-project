import { exigirSocio } from '@/lib/guard-admin';
import { verBuzon } from '@/lib/buzon';
import BuzonVista from '@/components/buzon/BuzonVista';
import { escribirBuzonSocioAction } from './actions';

export const dynamic = 'force-dynamic';

/** /socio → Buzón Agente DK (0065 / 0123): el socio escribe y ve solo lo suyo. */
export default async function BuzonSocio({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const jwt = await exigirSocio();
  const sp = await searchParams;
  const mensajes = await verBuzon(jwt, 100).catch(() => null);
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Mi Agencia · Cuenta</p>
        <h1 className="font-display mt-2 text-3xl font-semibold">Buzón Agente DK</h1>
        <p className="mt-1 text-sm text-niebla">Ideas, fallos que encuentres, preguntas o casos especiales que necesiten aprobación de DKitchen (montaje gratis, piloto de Experience, varios locales), con capturas o vídeos. Lo atiende Agente DK y dirección.</p>
      </header>
      <BuzonVista mensajes={mensajes} esAdmin={false} escribir={escribirBuzonSocioAction} ok={sp.ok === '1'} error={sp.e} />
    </div>
  );
}
