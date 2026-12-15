import { imagenOg, OG_TAMANO } from '@/lib/og';

export const alt = 'Seis marcas documentadas. Listas para tu cocina.';
export const size = OG_TAMANO;
export const contentType = 'image/png';

export default function Imagen() {
  return imagenOg('Marcas virtuales', 'Seis marcas documentadas. Listas para tu cocina.', 'Carta, precios, escandallos y procesos. Cuatro, con su propia app.');
}
