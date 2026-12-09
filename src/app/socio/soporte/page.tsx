import { exigirSocio } from '@/lib/guard-admin';
import AsistenteAgencia from '@/components/socio/AsistenteAgencia';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Soporte · Mi Agencia', robots: { index: false, follow: false } };

/** Soporte de Mi Agencia (0140): asistente IA con el material de la Academia y la licencia; los casos especiales van a DKitchen. */
export default async function Soporte() {
  await exigirSocio();
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vino">Mi Agencia · Soporte</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">Tu asistente</h1>
        <p className="mt-1 max-w-2xl text-sm text-pizarra">
          Responde con lo que enseña la Academia, las condiciones de tu licencia y el estado de tu cuenta. Precios especiales,
          otra pasarela, devoluciones o un cliente con un problema técnico: eso lo aprueba DKitchen, y el asistente te lo dirá.
        </p>
      </header>
      <AsistenteAgencia />
    </div>
  );
}
