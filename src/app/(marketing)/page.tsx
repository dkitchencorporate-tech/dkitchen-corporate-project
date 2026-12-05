import type { Metadata } from 'next';
import Portada from '@/components/dk/Portada';
import { QR_MENU } from '@/lib/pricing-config';

export const metadata: Metadata = {
  title: { absolute: 'DKitchen Corporate · App de pedidos propia y marcas para cocinas de reparto' },
  description: `Tu propia app de pedidos sin comisión por pedido (Signature) y marcas de comida a domicilio listas para tu cocina. Carta digital QR desde ${QR_MENU.planes.basico.mensual} €/mes, eventos y auditoría como servicios adicionales.`,
  alternates: { canonical: 'https://dkitchencorporate.es' },
};

/** Portada de marca. Con utm de flyer, propuesta o anuncio, next.config reescribe a /portada-qr/<origen>. */
export default function Home() {
  return <Portada />;
}
