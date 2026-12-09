import FormularioEntrar from '@/components/acceso/FormularioEntrar';

export const metadata = { title: 'Central · DKitchen', robots: { index: false, follow: false } };

/** Puerta Central (0138): solo el equipo de DKitchen. Después pide la verificación en dos pasos. */
export default function EntrarCentral() {
  return <FormularioEntrar puerta="central" destino="/admin-dkitchen/inicio" marca={<>D<span className="text-vino">Kitchen</span> · Central</>} subtitulo="Acceso de dirección y equipo de DKitchen." />;
}
