import Aparecer from '@/components/qr-landing/Aparecer';
import { Titulo } from '@/components/dk/Bloques';

/**
 * Comparativa de la licencia (10/12/2026, Alex: resaltar las ventajas de DKitchen; nada de países ni de nombres).
 * En ordenador, la columna de DKitchen se eleva sobre la tabla; en móvil y tablet, una ficha por fila, sin
 * desplazamiento lateral. Datos orientativos de cada TIPO de servicio: no se nombra ni se alude a nadie.
 */
export type Marca = 'si' | 'medio' | 'no';
export type FilaComparativa = { n: string; dk: string; detalle?: string; crm: [Marca, string]; rev: [Marca, string] };

const CRM = 'CRM general', REV = 'Reventa de apps';

function Signo({ m }: { m: Marca }) {
  return (
    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${m === 'si' ? 'bg-exito/15 text-exito' : m === 'medio' ? 'bg-oro/25 text-[#7A5A12]' : 'bg-tinta/[0.07] text-ceniza'}`}>
      {m === 'si' ? '✓' : m === 'medio' ? '~' : '✕'}
    </span>
  );
}
function Visto() {
  return <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-oro text-[13px] font-bold text-noche">✓</span>;
}

export default function ComparativaLicencia({ filas, cifras }: { filas: FilaComparativa[]; cifras: [string, string, string][] }) {
  return (
    <section id="comparativa" className="scroll-mt-16 bg-crema py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <Titulo etiqueta="Cómo se compara" texto="Lo que otros cobran aparte, aquí viene dentro." sub="Con un CRM general pagas una herramienta vacía y el producto lo pones tú. Con la reventa de apps sueles vender un solo producto. Aquí tienes cinco, con la técnica, la formación y tu propia cartera de clientes." />

        <div className="mt-10 grid gap-3 sm:grid-cols-3 md:mt-14 md:gap-4">
          {cifras.map(([c, t, d], i) => (
            <Aparecer key={t} retraso={i * 0.06} className="rounded-[24px] border border-linea bg-white p-5 md:p-7">
              <p className="font-display whitespace-nowrap text-4xl font-semibold tracking-tight text-vino lg:text-5xl">{c}</p>
              <p className="mt-2 font-semibold">{t}</p><p className="mt-1 text-sm text-niebla">{d}</p>
            </Aparecer>
          ))}
        </div>

        {/* Ordenador */}
        <div className="mt-14 hidden lg:block">
          <table className="w-full table-fixed border-separate border-spacing-0 text-left text-[15px]">
            <colgroup><col className="w-[21%]" /><col className="w-[33%]" /><col className="w-[23%]" /><col className="w-[23%]" /></colgroup>
            <thead>
              <tr className="align-bottom">
                <td className="pb-5" />
                <th scope="col" className="relative rounded-t-[28px] bg-noche px-7 pb-5 pt-7 text-white">
                  <span className="absolute -top-4 left-7 rounded-full bg-oro px-3.5 py-1.5 text-xs font-bold text-noche">Todo incluido</span>
                  <span className="font-display text-2xl font-semibold">Agencia D<span className="text-oro">Kitchen</span></span>
                </th>
                <th scope="col" className="px-6 pb-5 text-base font-semibold text-niebla">{CRM}</th>
                <th scope="col" className="px-6 pb-5 text-base font-semibold text-niebla">{REV}</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => {
                const fin = i === filas.length - 1;
                return (
                  <tr key={f.n} className="align-top">
                    <th scope="row" className="border-t border-linea-fuerte py-5 pr-5 font-semibold">{f.n}</th>
                    <td className={`border-t border-white/10 bg-noche px-7 py-5 text-white ${fin ? 'rounded-b-[28px] pb-8 shadow-[0_50px_70px_-40px_rgba(62,5,21,.8)]' : ''}`}>
                      <span className="flex gap-3"><Visto /><span><span className="block text-[17px] font-semibold leading-snug">{f.dk}</span>{f.detalle && <span className="mt-1 block text-sm text-white/60">{f.detalle}</span>}</span></span>
                    </td>
                    {[f.crm, f.rev].map(([m, t], k) => (
                      <td key={k} className={`border-t border-linea-fuerte bg-white/60 px-6 py-5 text-niebla ${k ? 'border-l border-l-linea' : ''}`}><span className="flex gap-2.5"><Signo m={m} /><span>{t}</span></span></td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Móvil y tablet */}
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:hidden">
          {filas.map((f) => (
            <article key={f.n} className="flex flex-col overflow-hidden rounded-[24px] border border-linea bg-white">
              <div className="bg-noche p-5 text-white">
                <h3 className="text-sm text-white/60">{f.n}</h3>
                <p className="mt-2 flex gap-3"><Visto /><span><span className="block text-lg font-semibold leading-snug">{f.dk}</span>{f.detalle && <span className="mt-1 block text-sm text-white/60">{f.detalle}</span>}</span></p>
                <p className="mt-3 text-xs font-semibold text-oro">Agencia DKitchen</p>
              </div>
              <dl className="grid flex-1 grid-cols-2 divide-x divide-linea text-sm">
                {([[CRM, f.crm], [REV, f.rev]] as const).map(([n, [m, t]]) => (
                  <div key={n} className="p-4"><dt className="text-xs font-semibold text-ceniza">{n}</dt><dd className="mt-1.5 flex gap-2 text-niebla"><Signo m={m} /><span className="min-w-0 [overflow-wrap:anywhere]">{t}</span></dd></div>
                ))}
              </dl>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs text-niebla">Comparación orientativa con lo habitual en cada tipo de servicio, a diciembre de 2026. Las condiciones de cada proveedor pueden variar.</p>
      </div>
    </section>
  );
}
