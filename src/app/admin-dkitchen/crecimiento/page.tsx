import { exigirAdmin } from '@/lib/guard-admin';
import { BLOQUES, LECCIONES } from '@/lib/crecimiento';

export const dynamic = 'force-dynamic';

/** Central → Privado → Crecimiento (16/12/2026): guía, apoyo y lecturas recomendadas, separado por bloques. */
export default async function Crecimiento() {
  await exigirAdmin();
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <header className="relative overflow-hidden rounded-[28px] bg-noche p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-vino/50 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-oro">Central · Privado</p>
        <h1 className="font-display relative mt-2 text-3xl font-semibold md:text-4xl">Crecimiento, guía y apoyo</h1>
        <p className="relative mt-2 max-w-2xl text-sm text-white/70">Lo que leer, escuchar y recordar. Primero el enlace gratuito; después, dónde comprarlo.</p>
        <nav className="relative mt-5 flex flex-wrap gap-2 text-sm">
          {[{ id: 'lecciones', nombre: 'Lecciones' }, ...BLOQUES].map((b) => (
            <a key={b.id} href={`#${b.id}`} className="rounded-full bg-white/10 px-4 py-2 font-medium ring-1 ring-white/15 hover:bg-white/20">{b.nombre}</a>
          ))}
        </nav>
      </header>

      <section id="lecciones" className="scroll-mt-6 rounded-[28px] border border-acero bg-white p-6">
        <h2 className="font-display text-2xl font-semibold">Lecciones de los vídeos de referencia</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {LECCIONES.map((l) => (
            <article key={l.titulo} className="rounded-2xl bg-papel p-5">
              <h3 className="font-semibold text-noche">{l.titulo}</h3>
              <p className="mt-2 text-[15px]">{l.idea}</p>
              <p className="mt-3 text-sm font-semibold text-vino">Regla: {l.regla}</p>
            </article>
          ))}
        </div>
      </section>

      {BLOQUES.map((b) => (
        <section key={b.id} id={b.id} className="scroll-mt-6 rounded-[28px] border border-acero bg-white p-6">
          <h2 className="font-display text-2xl font-semibold">{b.nombre}</h2>
          <p className="mt-1 text-sm text-niebla">{b.lema}</p>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {b.recursos.map((r) => (
              <li key={r.titulo} className="flex flex-col rounded-2xl bg-papel p-5">
                <p className="font-semibold text-noche">{r.titulo}</p>
                {r.autor && <p className="text-sm text-niebla">{r.autor}</p>}
                <p className="mt-2 flex-1 text-[15px]">{r.porque}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  {r.gratis && <a href={r.gratis.url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-tinta px-4 py-2 font-semibold text-white">{r.gratis.t}</a>}
                  {r.pago && <a href={r.pago.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-tinta px-4 py-2 font-semibold text-tinta">{r.pago.t}</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
