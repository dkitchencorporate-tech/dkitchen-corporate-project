import { exigirSocio } from '@/lib/guard-admin';
import { rutaSiBloqueada } from '@/lib/licencia-cobro';
import PuestaEnMarcha from '@/components/socio/PuestaEnMarcha';
import { listaProspectos, miContacto, enviosWhatsappHoy, esEstado } from '@/lib/prospeccion';
import CrmLista, { type DemoProspecto, type ZonaCrm } from '@/components/prospeccion/CrmLista';
import { comoCliente } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** /socio → Prospección (0058/0117/0120): cartera del comercial con Zona de Prospección Digital, demos interactivas y editor. */
export default async function ProspeccionSocio({ searchParams }: { searchParams: Promise<{ estado?: string; modo?: string; vista?: string; e?: string; ok?: string; zona?: string }> }) {
  const jwt = await exigirSocio();
  const bloqueo = await rutaSiBloqueada(jwt);
  if (bloqueo) return <PuestaEnMarcha ruta={bloqueo} zona="Prospección" />;
  const sp = await searchParams;
  const [lista, contacto, demos, enviosWaHoy] = await Promise.all([
    listaProspectos(jwt, null, null),
    miContacto(jwt),
    comoCliente(jwt, async (c) => (await c.query<{ d: Record<string, DemoProspecto> }>('SELECT dk.admin_prosp_demos() AS d')).rows[0].d).catch(() => ({} as Record<string, DemoProspecto>)),
    enviosWhatsappHoy(jwt),
  ]);
  const modo = sp.modo === 'digital' ? 'digital' : sp.modo === 'pie' ? 'pie' : 'todos';
  return (
    <CrmLista
      base="/socio/prospeccion"
      lista={lista}
      estado={esEstado(sp.estado) ? sp.estado : null}
      aviso={sp.e}
      ok={sp.ok}
      contacto={contacto}
      demos={demos}
      modo={modo}
      vista={sp.vista === 'tablero' ? 'tablero' : 'tarjetas'}
      enviosWaHoy={enviosWaHoy}
      zona={(['enviar', 'ruta', 'seguimiento', 'cartera'] as const).find((z) => z === sp.zona) ?? ('enviar' as ZonaCrm)}
    />
  );
}
