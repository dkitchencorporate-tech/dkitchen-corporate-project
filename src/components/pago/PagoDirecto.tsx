'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Formulario de pago directo con seguimiento del embudo (0032): anota la
 * vista, el primer campo tocado, el paso a la pasarela y la salida sin pagar
 * (con los segundos que estuvo). Solo un id de sesión aleatorio.
 */
function sesion(): string {
  try {
    let s = sessionStorage.getItem('dk-embudo');
    if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('dk-embudo', s); }
    return s;
  } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
}

function anotar(producto: string, evento: string, s: string, segundos?: number) {
  const cuerpo = JSON.stringify({ producto, evento, sesion: s, segundos });
  try {
    if (evento === 'salida' && navigator.sendBeacon) { navigator.sendBeacon('/api/embudo', new Blob([cuerpo], { type: 'application/json' })); return; }
    fetch('/api/embudo', { method: 'POST', body: cuerpo, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
  } catch {}
}

export interface DatosExperiencePago {
  formato: string;
  fecha: string;
  aforo: number;
  precioEntrada: number;
  cocina: string;
}

export default function PagoDirecto({
  producto,
  precio,
  boton,
  detalle = '',
  fraccionable,
  experience,
  ivaIncluido = false,
  mensual = false,
  etiquetaNegocio,
  tarifa,
  marcas,
  marcaInicial = '',
}: {
  producto: string;
  precio: number;
  boton: string;
  detalle?: string;
  fraccionable?: { cuotas: number; importeCuota: number };
  experience?: DatosExperiencePago;
  /** Precio con IVA incluido (licencia). */
  ivaIncluido?: boolean;
  /** Cobro mensual (licencia Pro). */
  mensual?: boolean;
  etiquetaNegocio?: string;
  /** Tarifa elegida según el caso del cliente (el servidor la comprueba). */
  tarifa?: string;
  /** Marcas del catálogo, si el producto necesita elegir una. */
  marcas?: { slug: string; nombre: string; concepto: string }[];
  marcaInicial?: string;
}) {
  const [enCuotas, setEnCuotas] = useState(false);
  const [estado, setEstado] = useState<'form' | 'enviando'>('form');
  const [error, setError] = useState('');
  const s = useRef('');
  const inicio = useRef(Date.now());
  const interes = useRef(false);
  const pagando = useRef(false);

  useEffect(() => {
    s.current = sesion();
    inicio.current = Date.now();
    anotar(producto, 'vista', s.current);
    const salir = () => { if (!pagando.current) anotar(producto, 'salida', s.current, (Date.now() - inicio.current) / 1000); };
    window.addEventListener('pagehide', salir);
    return () => window.removeEventListener('pagehide', salir);
  }, [producto]);

  const tocar = () => { if (!interes.current) { interes.current = true; anotar(producto, 'interes', s.current); } };

  async function pagar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEstado('enviando'); setError('');
    try {
      const r = await fetch('/api/pagar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(f),
          producto,
          detalle,
          ...(tarifa ? { tarifa } : {}),
          fraccionado: Boolean(fraccionable && enCuotas),
          ...(experience
            ? {
                formato: experience.formato,
                fecha: experience.fecha,
                aforo: experience.aforo,
                precioEntrada: experience.precioEntrada,
                cocina: experience.cocina,
              }
            : {}),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) { setError(j.error || 'No se pudo abrir el pago. Inténtalo de nuevo.'); setEstado('form'); return; }
      pagando.current = true;
      anotar(producto, 'checkout', s.current);
      window.location.href = j.url;
    } catch { setError('Sin conexión. Inténtalo de nuevo.'); setEstado('form'); }
  }

  const campo = 'w-full rounded-xl border border-acero bg-white px-4 py-3.5 text-[15px] text-tinta outline-none transition focus:border-vino focus:ring-2 focus:ring-vino/15';

  return (
    <form onSubmit={pagar} onFocus={tocar} className="grid gap-3">
      {marcas && (
        <label className="block text-sm font-semibold" htmlFor="pago-marca">La marca
          <select id="pago-marca" name="marca" required defaultValue={marcaInicial} className={`${campo} mt-1.5 font-normal`}>
            <option value="" disabled>Elige una marca del catálogo</option>
            {marcas.map((m) => <option key={m.slug} value={m.slug}>{m.nombre} · {m.concepto}</option>)}
          </select>
        </label>
      )}
      <input id="pago-nombre" name="nombre" required maxLength={80} placeholder="Tu nombre" autoComplete="name" className={campo} />
      <input id="pago-negocio" name="negocio" required maxLength={100} placeholder={etiquetaNegocio ?? 'Nombre de tu negocio'} autoComplete="organization" className={campo} />
      <input id="pago-email" name="email" type="email" required maxLength={254} placeholder="Correo (aquí te llega todo)" autoComplete="email" className={campo} />
      <input id="pago-telefono" name="telefono" type="tel" required maxLength={20} inputMode="tel" placeholder="Teléfono" autoComplete="tel" className={campo} />
      {fraccionable && (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pago">
          {([[false, 'Pago único', `${precio} €`], [true, `${fraccionable.cuotas} cuotas`, `${fraccionable.cuotas} × ${fraccionable.importeCuota} €`]] as [boolean, string, string][]).map(([v, t, d]) => (
            <button key={t} type="button" role="radio" aria-checked={enCuotas === v} onClick={() => setEnCuotas(v)}
              className={`rounded-xl border px-3 py-3 text-left text-sm ${enCuotas === v ? 'border-vino bg-vino/5' : 'border-linea'}`}>
              <span className="block font-semibold">{t}</span><span className="text-niebla">{d} + IVA</span>
            </button>
          ))}
        </div>
      )}
      {fraccionable && enCuotas && <p className="text-xs text-niebla">Hoy pagas {fraccionable.importeCuota} € + IVA y la segunda cuota se cobra sola al mes siguiente ({fraccionable.cuotas * fraccionable.importeCuota} € en total).</p>}
      {error && <p role="alert" className="rounded-xl bg-vino/10 px-4 py-3 text-sm text-vino">{error}</p>}
      <button type="submit" disabled={estado === 'enviando'} aria-busy={estado === 'enviando'} className="mt-1 rounded-full bg-vino px-7 py-4 text-[16px] font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60">
        {estado === 'enviando' ? 'Abriendo el pago seguro…' : ivaIncluido
          ? `${boton} · ${precio.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €${mensual ? '/mes' : ''} (IVA incl.)`
          : `${boton} · ${(fraccionable && enCuotas ? fraccionable.importeCuota : precio).toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)} €${mensual ? '/mes' : ''} + IVA${fraccionable && enCuotas ? ' hoy' : ''}`}
      </button>
      <p className="text-center text-xs text-ceniza">Pagas en la página segura de Stripe. Al confirmarse te llegan el contrato y la factura.</p>
    </form>
  );
}
