import FormularioEntrar from '@/components/acceso/FormularioEntrar';

export const metadata = { title: 'Entrar · Admin de tu restaurante · DKitchen', robots: { index: false, follow: false } };

/** Puerta Admin (0138): solo los restaurantes. Central y Mi Agencia tienen su propia entrada. */
export default function EntrarAdmin() {
  return <FormularioEntrar puerta="admin" destino="/panel" marca={<>D<span className="text-vino">Kitchen</span> · Admin</>} subtitulo="Entra en el Admin de tu restaurante: tu carta, tu QR y tus pedidos." />;
}
