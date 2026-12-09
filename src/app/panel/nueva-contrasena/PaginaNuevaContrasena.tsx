import { Suspense } from 'react';
import FormularioNuevaContrasena from './FormularioNuevaContrasena';
import { NOMBRE_PUERTA, type Puerta } from '@/lib/puertas';

/** 0139: la versión con puerta (/panel/nueva-contrasena/agencia o /central) reutiliza esta página. */
export function PaginaNuevaContrasena({ puerta = 'admin' }: { puerta?: Puerta }) {
  return (
    <div className="min-h-screen bg-[#FDFCF8] flex items-center justify-center px-6 py-24">
      <div className="max-w-md w-full">
        <h1 className="text-3xl font-black text-gray-900 mb-2 text-center">Fija tu contraseña</h1>
        <p className="text-gray-600 text-center mb-8">
          {puerta === 'agencia' ? 'Con esto activas tu acceso a Mi Agencia: tus clientes, tu cobro y tu Academia.' : puerta === 'central' ? 'Con esto activas tu acceso a Central.' : `Con esto activas tu acceso al ${NOMBRE_PUERTA.admin} de tu restaurante, donde gestionas tu carta y tu QR.`}
        </p>
        <Suspense fallback={null}>
          <FormularioNuevaContrasena puerta={puerta} />
        </Suspense>
      </div>
    </div>
  );
}
