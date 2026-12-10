'use client';

import { useState } from 'react';
import { PRODUCTOS_PAGO } from '@/lib/productos-pago';
import { CODIGO_VENDEDOR } from '@/lib/socio-codigo';

/**
 * 30/10/2026 (karc0): la fase «Llamada hecha» prometía el enlace de pago y la
 * ficha no lo daba. El enlace lleva a /pagar/<producto>: el precio lo pone el
 * servidor (/api/pagar desde el catálogo), aquí solo se comparte.
 * 10/12: con la tarifa del caso ya elegida, también para las marcas, y con el código del licenciado si el
 * cliente es suyo (sin él, el cobro entraría en la cuenta de DKitchen).
 */
const PAGOS = { experience: ['experience'], signature: ['signature'], auditoria: ['auditoria'], dark_kitchen: ['marca', 'marca-cuota'] } as const;

export default function EnlacePagoProyecto({ producto, telefono, email, codigo }: { producto: keyof typeof PAGOS; telefono: string | null; email: string; codigo?: string | null }) {
  const ids = PAGOS[producto];
  const [id, setId] = useState<string>(ids[0]);
  const [tarifa, setTarifa] = useState('');
  const [copiado, setCopiado] = useState(false);
  const p = PRODUCTOS_PAGO[id];
  const q = new URLSearchParams();
  if (p.tarifas) q.set('tarifa', tarifa || p.tarifas[0].id);
  const v = String(codigo ?? '').trim().toUpperCase();
  if (CODIGO_VENDEDOR.test(v)) q.set('v', v);
  const url = `https://dkitchencorporate.es/pagar/${id}${q.size ? `?${q}` : ''}`;
  const texto = `Hola, aquí tienes el enlace para confirmar y pagar tu servicio de DKitchen: ${url}`;
  const tel = (telefono ?? '').replace(/\D/g, '').replace(/^(?!34)(\d{9})$/, '34$1');
  const campo = 'mt-1 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm';
  return (
    <section className="rounded-[22px] border border-vino/30 bg-white p-5">
      <p className="text-sm font-semibold">Enlace de pago</p>
      <p className="mt-1 text-xs text-niebla">Envíaselo cuando hayáis cerrado los detalles. El pago te llega por correo y queda en Proyectos; avanza entonces la fase.</p>
      {ids.length > 1 && (
        <label className="mt-3 block text-xs font-semibold">Qué va a pagar
          <select value={id} onChange={(e) => { setId(e.target.value); setTarifa(''); setCopiado(false); }} className={campo}>
            {ids.map((x) => <option key={x} value={x}>{PRODUCTOS_PAGO[x].nombre}</option>)}
          </select>
        </label>
      )}
      {p.tarifas && (
        <label className="mt-3 block text-xs font-semibold">Su caso
          <select value={tarifa || p.tarifas[0].id} onChange={(e) => { setTarifa(e.target.value); setCopiado(false); }} className={campo}>
            {p.tarifas.map((t) => <option key={t.id} value={t.id}>{t.nombre} · {t.precio} €{p.mensual ? '/mes' : ''} + IVA</option>)}
          </select>
        </label>
      )}
      <code className="mt-3 block break-all rounded-xl bg-papel p-3 text-xs">{url}</code>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button type="button" onClick={() => { navigator.clipboard?.writeText(url); setCopiado(true); }} className="rounded-full border border-linea px-4 py-2 font-semibold">{copiado ? 'Copiado ✓' : 'Copiar'}</button>
        <a href={`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] px-4 py-2 font-semibold text-white">WhatsApp</a>
        <a href={`mailto:${email}?subject=${encodeURIComponent('Tu enlace de pago · DKitchen')}&body=${encodeURIComponent(texto)}`} className="rounded-full bg-vino px-4 py-2 font-semibold text-white">Correo</a>
      </div>
    </section>
  );
}
