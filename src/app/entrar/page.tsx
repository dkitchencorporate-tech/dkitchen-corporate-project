import { URL_PRINCIPAL } from '@/lib/puertas';
import FormularioEntrar from '@/components/acceso/FormularioEntrar';

export const metadata = { title: 'Mi Agencia · Agencia DKitchen', robots: { index: false, follow: false } };

/** Puerta Mi Agencia (0138): solo licenciados, en agencia.dkitchencorporate.es (sesión aparte de Central y de Admin). */
export default function EntrarAgencia() {
  return <FormularioEntrar puerta="agencia" destino="/socio/hoy" marca={<>Agencia D<span className="text-vino">Kitchen</span> · Mi Agencia</>} subtitulo="Entra en tu agencia: tus clientes, tu cobro, tu prospección y tu Academia."
    pie={<p className="mt-6 text-center text-sm text-niebla">¿Aún no tienes tu licencia? <a href={`${URL_PRINCIPAL}/emprende`} className="inline-flex min-h-[44px] items-center font-semibold text-vino underline underline-offset-4">Conócela →</a></p>} />;
}
