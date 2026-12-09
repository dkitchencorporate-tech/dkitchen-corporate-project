import type { Metadata } from 'next';
import { PaginaNuevaContrasena } from './PaginaNuevaContrasena';

export const metadata: Metadata = {
  title: 'Fija tu contraseña | DKitchen',
  robots: { index: false, follow: false },
};

export default function NuevaContrasenaPage() {
  return <PaginaNuevaContrasena />;
}
