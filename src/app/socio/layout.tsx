import React from 'react';
import { exigirSocio } from '@/lib/guard-admin';
import ArmazonAgencia from '@/components/socio/ArmazonAgencia';

export const metadata = { title: 'Agencia DKitchen · Mi Agencia', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Mi Agencia (0052; nombre desde el 09/12, 0138): la zona privada del licenciado, en su propio subdominio
 * (agencia.dkitchencorporate.es). Nunca es Central, que es solo de DKitchen (regla de acceso de karc0).
 */
export default async function SocioLayout({ children }: { children: React.ReactNode }) {
  const jwt = await exigirSocio();
  return <ArmazonAgencia jwt={jwt}>{children}</ArmazonAgencia>;
}
