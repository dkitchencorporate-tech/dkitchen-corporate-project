/**
 * «Dar de alta a un local» (09/12/2026, auditoría UX del licenciado): el licenciado abre el alta del
 * producto con su código ya puesto (?v=CODIGO) y el dueño paga en su propio móvil o en el del
 * licenciado; o se lo manda por WhatsApp. El alta, la atribución y el cobro son los de siempre.
 */
const PRODUCTOS = [
  { id: 'qr', titulo: 'Carta QR', texto: 'La carta en el móvil. El dueño elige plan y paga; queda activo al momento.', ruta: '/qr#planes', mensaje: 'Aquí tienes tu carta digital con QR, para darte de alta en un par de minutos:' },
  { id: 'signature', titulo: 'App Signature', texto: 'La app propia del restaurante. Pide la demo con su carta o paga la entrada.', ruta: '/signature', mensaje: 'Aquí tienes la app propia para tu restaurante (Signature):' },
  { id: 'experience', titulo: 'Experience', texto: 'Un evento con entradas. El dueño elige formato, fecha y aforo. Si ya ha hecho alguno, al pagar elige su tarifa.', ruta: '/experience', mensaje: 'Aquí tienes los eventos Experience para llenar tus días flojos:' },
  { id: 'auditoria', titulo: 'Auditoría', texto: 'El informe de su ficha de Google, sus reseñas, sus redes y su carta. Un pago único.', ruta: '/pagar/auditoria', mensaje: 'Aquí tienes la auditoría de tus canales, para ver qué arreglar primero:' },
  { id: 'marca', titulo: 'Marca a domicilio', texto: 'Una marca del catálogo en su cocina. El dueño elige la marca y paga su desarrollo.', ruta: '/pagar/marca', mensaje: 'Aquí tienes el enlace para sumar una marca de comida a domicilio a tu cocina:' },
  { id: 'marca-cuota', titulo: 'Cuota de una marca', texto: 'Envíalo cuando la marca ya esté activa. Usa el mismo correo y local que en la compra.', ruta: '/pagar/marca-cuota', mensaje: 'Tu marca ya está activa. Aquí tienes el enlace de su cuota mensual (usa el mismo correo y nombre de local que en la compra):' },
] as const;

/** cobro: true = su Stripe activo · false = licenciado sin cobro conectado · null = socio sin licencia (agente). */
export default function AltaLocal({ sitio, codigo, cobro = null }: { sitio: string; codigo: string; cobro?: boolean | null }) {
  const enlace = (ruta: string) => {
    const [camino, ancla] = ruta.split('#');
    return `${sitio}${camino}?v=${codigo}${ancla ? `#${ancla}` : ''}`;
  };
  return (
    <section className="rounded-[22px] border border-tinta bg-noche p-5 text-white sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-oro">Dar de alta a un local</p>
      <p className="mt-2 max-w-2xl text-sm text-white/70">Ábrelo delante del dueño (paga en su móvil o en el tuyo) o mándaselo por WhatsApp. Lleva tu código: el alta y el cobro quedan a tu nombre y lo ves en «Clientes».</p>
      {cobro === false && (
        <a href="/socio/cobro" className="mt-4 block rounded-2xl bg-oro/15 px-4 py-3 text-sm text-white ring-1 ring-oro/40">
          <strong className="text-oro">Antes de tu primera alta, conecta tu cobro.</strong> Sin tu Stripe activo, el pago no puede entrar a tu nombre. Son unos minutos: <span className="underline">ir a Cobro →</span>
        </a>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PRODUCTOS.map((p) => {
          const url = enlace(p.ruta);
          return (
            <div key={p.id} className="flex flex-col rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <p className="font-semibold">{p.titulo}</p>
              <p className="mt-1 flex-1 text-sm text-white/60">{p.texto}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={url} target="_blank" rel="noopener" className="rounded-full bg-vino px-4 py-2.5 text-sm font-semibold text-white">Abrir el alta</a>
                <a href={`https://wa.me/?text=${encodeURIComponent(`${p.mensaje} ${url}`)}`} target="_blank" rel="noopener noreferrer" className="rounded-full px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:ring-white/50">Enviar por WhatsApp</a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
