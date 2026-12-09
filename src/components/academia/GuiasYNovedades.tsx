import Link from 'next/link';
import { GUIAS, NOVEDADES, type Novedad } from '@/lib/academia/guias';

/** Guías de Mi Agencia y consejos/novedades de la Academia (09/12/2026). Sin JavaScript: <details> nativo. */

const ETIQUETA: Record<Novedad['tipo'], string> = { consejo: 'Consejo', objecion: 'Objeción', novedad: 'Novedad', enfoque: 'Enfoque' };

export function GuiasMiAgencia() {
  return (
    <section className="scroll-mt-20 space-y-3" id="guias">
      <h2 className="font-display text-2xl font-bold">Manual de Mi Agencia: 6 guías</h2>
      <p className="text-sm text-niebla">Cómo se usa todo, paso a paso: cobrar, tus datos y los contratos, las altas, tu día, el soporte y tu liquidación. Consúltalas cuando las necesites; no tienen examen.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {GUIAS.map((g) => (
          <details key={g.id} className="dk-carta group rounded-[22px] border border-linea bg-white p-4 open:border-vino/50">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
              <span>
                <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-vino">{g.id} · {g.minutos} min · {g.cuando}</span>
                <span className="font-display mt-1 block text-lg font-bold leading-snug">{g.titulo}</span>
              </span>
              <span aria-hidden className="mt-1 text-xl text-niebla transition group-open:rotate-45">+</span>
            </summary>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
              {g.pasos.map((p) => <li key={p}>{p}</li>)}
            </ol>
            <div className="mt-4 rounded-2xl bg-papel p-3">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-vino">Ojo</p>
              <ul className="mt-1 space-y-1.5 text-sm">{g.ojo.map((o) => <li key={o}>· {o}</li>)}</ul>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link href={g.donde.href} className="rounded-full bg-carbon px-4 py-2 text-xs font-semibold text-white">Ir a {g.donde.texto} →</Link>
              {g.video
                ? <a href={g.video} target="_blank" rel="noopener noreferrer" className="rounded-full px-4 py-2 text-xs font-semibold ring-1 ring-linea">Ver la clase en vídeo</a>
                : <span className="text-xs text-niebla">Clase en vídeo: en preparación</span>}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Novedades() {
  return (
    <section className="scroll-mt-20 space-y-3" id="novedades">
      <h2 className="font-display text-2xl font-bold">Consejos y novedades</h2>
      <p className="text-sm text-niebla">Lo que funciona en la calle, objeciones nuevas y cambios de la Plataforma. Se actualiza a menudo: pásate cada semana.</p>
      <ul className="grid gap-3 md:grid-cols-2">
        {NOVEDADES.map((n) => (
          <li key={n.titulo} className="rounded-[22px] border border-linea bg-white p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-vino">{ETIQUETA[n.tipo]} · {new Date(`${n.fecha}T12:00:00Z`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</p>
            <p className="font-display mt-1 text-lg font-bold leading-snug">{n.titulo}</p>
            <p className="mt-1 text-sm text-pizarra">{n.texto}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
