import Link from 'next/link';
import { PREGUNTAS_SIN_CAMBIAR, DESPUES_PRIMER_MES } from '@/lib/preguntas-sin-cambiar';

export const PREGUNTAS: [string, string][] = [
  ['¿Qué pasa después del primer mes a 1 €?', DESPUES_PRIMER_MES],
  ['¿Y si no me convence?', 'Tienes 30 días de garantía: si el plan Local a 1 € no te convence, te devolvemos el euro y te llevas tu carta en PDF. Sin preguntas.'],
  ['¿Tengo que montar yo la carta?', 'No hace falta. Sube una foto de tu carta desde el Admin y te proponemos platos, precios y alérgenos para que solo los revises. Y si prefieres no tocar nada, la Puesta a punto (49 €; 29 € si la pides al darte de alta) te la deja montada entera, con tu TPV, tus impresoras y la formación de tu equipo.'],
  ...PREGUNTAS_SIN_CAMBIAR,
  ['¿Mis clientes pueden pedir desde la carta?', 'Depende del plan. En Carta, la carta es para mirar y se pide al camarero como siempre. En Local y Sala, tu cliente pide desde el móvil y el camarero lo confirma con un toque; tu TPV sigue cobrando. Si quieres que pidan y paguen solos, sin camarero, eso es DKitchen Signature.'],
  ['¿Tengo que reimprimir el QR si cambio la carta?', 'Nunca. El QR apunta siempre a tu carta; los cambios se ven al momento.'],
  ['¿Puedo cambiar de plan?', 'Sí, cuando quieras y desde tu Admin, sin perder tu carta ni tu QR.'],
  ['¿Los QR físicos van aparte?', 'Sí. Se piden desde tu Admin una vez activada la cuenta; no están incluidos en la cuota.'],
];

/** Preguntas frecuentes y cierre de /qr (rediseño 29/09/2026). */
export default function PreguntasQr() {
  return (
    <>
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto grid max-w-5xl gap-12 px-6 md:grid-cols-[1fr_1.4fr] md:px-8">
          <div>
            <p className="etiqueta-dk text-vino">Preguntas</p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.02] text-tinta md:text-5xl">Lo que suelen preguntarnos.</h2>
          </div>
          <div className="divide-y divide-black/10 border-y border-black/10">
            {PREGUNTAS.map(([p, r]) => (
              <details key={p} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold text-tinta">
                  {p}
                  <span aria-hidden="true" className="text-2xl font-light text-black/40 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-xl leading-relaxed text-black/60">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-tinta py-24 text-center text-white md:py-32">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(163,24,74,.22),transparent)]" />
        <div className="relative mx-auto max-w-3xl px-6">
          <h2 className="font-display text-5xl font-semibold leading-[1.0] md:text-7xl">Tu carta digital, hoy mismo.</h2>
          <p className="mx-auto mt-5 max-w-lg text-lg text-white/60">Actívala por 1 € y súbela en una tarde. Si algo no te convence, lo dejas.</p>
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <a href="#planes" className="rounded-full bg-white px-8 py-4 text-[15px] font-semibold text-tinta">Ver planes</a>
            <Link href="/signature" className="rounded-full border border-white/20 px-8 py-4 text-[15px] font-semibold">Conocer DKitchen Signature</Link>
          </div>
        </div>
      </section>
    </>
  );
}
