import { notFound } from 'next/navigation';
import { PaginaNuevaContrasena } from '../PaginaNuevaContrasena';

export const metadata = { title: 'Fija tu contraseña | DKitchen', robots: { index: false, follow: false } };

/** 0139: fija la contraseña y lleva a la puerta de la cuenta (Mi Agencia o Central). */
export default async function NuevaContrasenaPuerta({ params }: { params: Promise<{ puerta: string }> }) {
  const { puerta } = await params;
  if (puerta !== 'agencia' && puerta !== 'central') notFound();
  return <PaginaNuevaContrasena puerta={puerta} />;
}
