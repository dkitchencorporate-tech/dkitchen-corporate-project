'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { enviarADKitchenAction, preguntarAsistenteAction } from '@/app/socio/soporte/actions';

type Msg = { rol: 'yo' | 'ia'; texto: string; ir?: string | null };
const DESTINOS: Record<string, [string, string]> = {
  hoy: ['/socio/hoy', 'Hoy'], clientes: ['/socio', 'Mis clientes'], prospeccion: ['/socio/prospeccion', 'Prospección'],
  tareas: ['/socio/tareas', 'Tareas'], plan: ['/socio/plan', 'Plan'], cobro: ['/socio/cobro', 'Cobro'], fiscal: ['/socio/cobro#fiscal', 'Datos fiscales'],
  kit: ['/socio/kit', 'Kit de venta'], academia: ['/academia', 'Academia'], buzon: ['/socio/buzon', 'Buzón'],
};
const SUGERENCIAS = [
  '¿Qué me falta para poder dar altas?',
  '¿Cómo conecto mi Stripe si ya tengo cuenta?',
  'Un dueño me dice que ya tiene carta en PDF. ¿Qué le respondo?',
  '¿Cuánto me quedo de una Carta QR y cuándo me facturáis?',
];

/** Asistente de Mi Agencia (0140): IA con el material de la Academia y la licencia; si no basta, el caso va a DKitchen. */
export default function AsistenteAgencia() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ticket, setTicket] = useState(false);
  const [nota, setNota] = useState('');
  const [enviado, setEnviado] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }); }, [msgs, cargando]);

  async function preguntar(p: string) {
    const q = p.trim();
    if (!q || cargando) return;
    const lista: Msg[] = [...msgs, { rol: 'yo', texto: q }];
    setMsgs(lista); setTexto(''); setAviso(null); setCargando(true); setEnviado(false);
    try {
      const r = await preguntarAsistenteAction(lista.map(({ rol, texto }) => ({ rol, texto })));
      if (r.ok) {
        setMsgs([...lista, { rol: 'ia', texto: r.respuesta.join('\n'), ir: r.ir }]);
        if (r.ticket) setTicket(true);
      } else { setAviso(r.error); setTicket(true); }
    } catch { setAviso('No se pudo conectar. Inténtalo de nuevo.'); }
    setCargando(false);
  }

  async function enviar() {
    setCargando(true);
    const r = await enviarADKitchenAction(msgs.map(({ rol, texto }) => ({ rol, texto })), nota).catch(() => ({ ok: false, error: 'No se pudo enviar.' }));
    setCargando(false);
    if (r.ok) { setEnviado(true); setTicket(false); setNota(''); } else setAviso(r.error ?? 'No se pudo enviar.');
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[22px] border border-linea bg-white p-4 sm:p-5">
        {msgs.length === 0 && (
          <div>
            <p className="text-sm text-pizarra">Pregunta lo que necesites para vender, cobrar o usar Mi Agencia. Prueba con:</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGERENCIAS.map((s) => <button key={s} onClick={() => preguntar(s)} className="rounded-full bg-papel px-3 py-2 text-left text-xs font-semibold">{s}</button>)}
            </div>
          </div>
        )}
        <ul className="space-y-3" aria-live="polite">
          {msgs.map((m, i) => (
            <li key={i} className={m.rol === 'yo' ? 'flex justify-end' : ''}>
              <div className={`max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm ${m.rol === 'yo' ? 'bg-carbon text-white' : 'bg-papel text-carbon'}`}>
                {m.texto}
                {m.ir && DESTINOS[m.ir] && <Link href={DESTINOS[m.ir][0]} className="mt-2 block font-semibold text-vino underline">Ir a {DESTINOS[m.ir][1]} →</Link>}
              </div>
            </li>
          ))}
          {cargando && <li className="text-sm text-niebla">Pensando…</li>}
        </ul>
        <div ref={fin} />
        {aviso && <p role="alert" className="mt-3 rounded-2xl bg-vino/10 px-4 py-3 text-sm text-vino">{aviso}</p>}
        <form onSubmit={(e) => { e.preventDefault(); preguntar(texto); }} className="mt-4 flex gap-2">
          <label htmlFor="pregunta" className="sr-only">Tu pregunta</label>
          <input id="pregunta" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={700} placeholder="Escribe tu duda…"
            className="min-w-0 flex-1 rounded-full border border-linea bg-white px-4 py-3 text-sm outline-none focus:border-tinta" />
          <button disabled={cargando || !texto.trim()} className="rounded-full bg-vino px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Preguntar</button>
        </form>
      </div>

      <div className={`rounded-[22px] border p-4 sm:p-5 ${ticket ? 'border-vino/40 bg-vino/5' : 'border-linea bg-white'}`}>
        <p className="text-sm font-semibold">{ticket ? 'Esto lo tiene que ver DKitchen' : '¿Necesitas que lo vea una persona?'}</p>
        <p className="mt-1 text-xs text-pizarra">Se envía la conversación al equipo de DKitchen. La respuesta te llega a Mi Agencia → Buzón.</p>
        <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={800} rows={2} placeholder="Añade lo que quieras (opcional)"
          className="mt-3 w-full rounded-xl border border-linea bg-white px-3 py-2.5 text-sm outline-none focus:border-tinta" />
        <button onClick={enviar} disabled={cargando || (!msgs.length && !nota.trim())} className="mt-2 rounded-full bg-carbon px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Enviar a DKitchen</button>
        {enviado && <p role="status" className="mt-2 text-sm font-medium text-tinta">Enviado. Te avisamos en el <Link href="/socio/buzon" className="underline">Buzón</Link>.</p>}
      </div>
    </div>
  );
}
