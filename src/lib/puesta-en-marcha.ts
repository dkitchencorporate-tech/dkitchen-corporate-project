import type { RutaLicencia } from '@/lib/licencia-cobro';

/**
 * Los 5 pasos de la puesta en marcha (0137/0140/0142 · decisión de Alex: aunque haya pagado, no vende hasta tener cobro,
 * datos fiscales, certificado y compromisos). Única fuente: la usan el panel, el menú y las zonas aún cerradas.
 */
export type TareaPaso = { texto: string; detalle?: string; ok: boolean; avance?: { hecho: number; de: number } };
export type PasoMarcha = {
  id: string; titulo: string; corto: string; tiempo: string; ok: boolean;
  porque: string; ten?: string; antes?: string; tareas: TareaPaso[]; boton: { href: string; texto: string } | null;
};

export function pasosDeLaRuta(r: RutaLicencia): PasoMarcha[] {
  const cobro = r.cobro && r.prueba;
  const cert = !!r.certificada_en;
  const faltan = [!cobro && 'el cobro', !r.fiscal && 'los datos fiscales', !cert && 'el certificado'].filter((x): x is string => !!x);
  const lista = faltan.length > 1 ? `${faltan.slice(0, -1).join(', ')} y ${faltan[faltan.length - 1]}` : faltan[0];
  const dias = Math.min(r.repaso.completos, 3);
  return [
    {
      id: 'acceso', titulo: 'Protege tu acceso', corto: 'Contraseña y móvil', tiempo: '2 min', ok: true,
      porque: 'Nadie entra en tu agencia sin tu contraseña y el código de tu móvil.',
      tareas: [{ texto: 'Crear tu contraseña', ok: true }, { texto: 'Activar la verificación en dos pasos', ok: true }],
      boton: null,
    },
    {
      id: 'cobro', titulo: 'Activa tu cobro', corto: 'Conecta Stripe y prueba con 1 €', tiempo: 'Unos 20 min', ok: cobro,
      porque: 'Stripe es la pasarela con la que cobras a tus clientes. El dinero entra en tu cuenta, a tu nombre; DKitchen no lo toca.',
      ten: 'Ten a mano tu DNI o NIE, el IBAN de tu banco y el móvil.',
      tareas: [
        { texto: 'Conectar tu cuenta de Stripe', detalle: 'Creas una nueva o usas la que ya tengas.', ok: r.cobro },
        { texto: 'Hacer la prueba de 1 €', detalle: 'Pagas como si fueras tu primer cliente. Después puedes devolvértelo desde Stripe.', ok: r.prueba },
      ],
      boton: cobro ? null : { href: '/socio/cobro', texto: r.cobro ? 'Hacer la prueba de 1 €' : 'Conectar mi Stripe' },
    },
    {
      id: 'fiscal', titulo: 'Añade tus datos fiscales', corto: 'Salen en tus contratos', tiempo: '2 min', ok: !!r.fiscal,
      porque: 'Cada cliente que des de alta recibe su contrato al momento, contigo como proveedor. Los escribes una vez y sirven para todos.',
      ten: 'Ten a mano tu NIF y tu domicilio fiscal.',
      tareas: [{ texto: 'Escribir tu nombre o razón social, tu NIF y tu domicilio', ok: !!r.fiscal }],
      boton: r.fiscal ? null : { href: '/socio/cobro#fiscal', texto: 'Añadir mis datos' },
    },
    {
      id: 'certificado', titulo: 'Consigue tu certificado', corto: 'La Academia, a tu ritmo', tiempo: 'Desde 3 días', ok: cert,
      porque: 'Llegas a tu primera visita sabiendo qué ofrecer, cómo enseñarlo y qué responder.',
      ten: 'Si un test no sale, lo repites. Tras dos intentos fallidos seguidos, esperas 24 horas y vuelves con lo repasado.',
      tareas: [
        { texto: 'Lecciones', ok: cert || r.lecciones >= 8, avance: { hecho: r.lecciones, de: 8 } },
        { texto: 'Tests', ok: cert || r.tests >= 3, avance: { hecho: r.tests, de: 3 } },
        { texto: 'Escenarios de venta', ok: cert || r.escenarios >= 8, avance: { hecho: r.escenarios, de: 8 } },
        { texto: 'Días de Entrenador', ok: cert || dias >= 3, avance: { hecho: dias, de: 3 } },
      ],
      boton: cert ? null : { href: '/academia', texto: r.lecciones ? 'Seguir en la Academia' : 'Empezar la lección 1' },
    },
    {
      id: 'compromisos', titulo: 'Acepta tus compromisos', corto: 'El último: abre tus altas', tiempo: '5 min', ok: !!r.conducta,
      porque: 'Son las normas que protegen a tus clientes y tu trabajo. Iguales para todos los licenciados.',
      tareas: [{ texto: 'Leerlos y aceptarlos', ok: !!r.conducta }],
      antes: !r.conducta && faltan.length ? `Se aceptan al final. Antes te ${faltan.length > 1 ? 'faltan' : 'falta'} ${lista}.` : undefined,
      boton: r.conducta ? null : { href: '/socio/compromisos', texto: faltan.length ? 'Leerlos ya' : 'Leer y aceptar' },
    },
  ];
}
