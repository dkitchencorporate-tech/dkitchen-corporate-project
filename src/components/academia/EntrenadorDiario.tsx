'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { empezarDiarioAction, responderDiarioAction } from '@/app/academia/entrenador-actions';

/**
 * Entrenador diario (0137, 09/12/2026 · sustituye a «Repaso rápido»). Tres herramientas para cada día:
 * repaso espaciado (la tarjeta fallada vuelve mañana; la acertada, cada vez más tarde), objeciones contra reloj
 * (10 s por respuesta) y la calculadora de lo que se queda el licenciado con los precios oficiales.
 * La corrección es del servidor; la base guarda cada respuesta y lleva la racha.
 */
export type Dias = { completos: number; racha: number; hoy: number };
export type DatosDinero = {
  precios: { carta: number; local: number; sala: number; signature: number; experience: number };
  reparto: Record<'vitalicia' | 'pro', { signatureQr: number; experienceAuditoria: number }>;
  plan: 'vitalicia' | 'pro';
};
type Pregunta = { id: string; texto: string; opciones: string[] };
type Resultado = { acierto: boolean; tarde: boolean; correcta: string; porque: string; mejora: string };
type Sesion = { tipo: 'repaso' | 'reloj'; token: string; preguntas: Pregunta[]; i: number; bien: number; res: Resultado | null; fallos: { texto: string; correcta: string }[] };

const RELOJ = 10_000;
const eur = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';

function Ejercicio({ s, setS, setDias, salir }: { s: Sesion; setS: (s: Sesion | null) => void; setDias: (d: Dias) => void; salir: () => void }) {
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [quedan, setQuedan] = useState(RELOJ);
  const t0 = useRef(Date.now());
  const q = s.preguntas[s.i];
  const fin = s.i >= s.preguntas.length;

  const responder = (opcion: number) => {
    if (s.res || pendiente) return;
    const ms = Date.now() - t0.current;
    empezar(async () => {
      const r = await responderDiarioAction(s.token, q.id, opcion, ms);
      if (!r.resultado) { setError(r.error ?? 'No se pudo corregir.'); return; }
      setError(r.error ?? null);
      if (r.dias) setDias(r.dias);
      const res = r.resultado;
      setS({ ...s, res, bien: s.bien + (res.acierto ? 1 : 0), fallos: res.acierto ? s.fallos : [...s.fallos, { texto: q.texto, correcta: res.correcta }] });
    });
  };

  // Reloj: 10 s por objeción; si se acaba, cuenta como fallo.
  useEffect(() => {
    if (fin || s.res) return;
    t0.current = Date.now();
    setQuedan(RELOJ);
    if (s.tipo !== 'reloj') return;
    const id = setInterval(() => {
      const r = RELOJ - (Date.now() - t0.current);
      setQuedan(Math.max(0, r));
      if (r <= 0) { clearInterval(id); responder(-1); }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.i, s.res, fin]);

  if (fin) {
    const nota = Math.round((s.bien / s.preguntas.length) * 100);
    return (
      <div className="space-y-4 rounded-[22px] border border-linea bg-white p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-vino">{s.tipo === 'reloj' ? 'Objeciones contra reloj' : 'Repaso del día'} · terminado</p>
        <p className="font-display text-3xl font-bold">{s.bien} de {s.preguntas.length} <span className="text-lg text-niebla">({nota} %)</span></p>
        {s.fallos.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Lo que tienes que repasar</p>
            {s.fallos.map((f) => <div key={f.texto} className="rounded-2xl bg-papel p-3 text-sm"><p>{f.texto}</p><p className="mt-1 font-semibold text-exito">→ {f.correcta}</p></div>)}
            {s.tipo === 'repaso' && <p className="text-xs text-niebla">Estas tarjetas vuelven mañana. Las que aciertes irán apareciendo cada vez más espaciadas.</p>}
          </div>
        ) : <p className="text-sm text-exito">Sin fallos. Mañana, más.</p>}
        <button type="button" onClick={salir} className="min-h-[44px] rounded-full bg-vino px-5 text-sm font-semibold text-white">Volver al entrenador</button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-[22px] border border-linea bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-[0.2em] text-vino">
        <span>{s.tipo === 'reloj' ? 'Objeciones contra reloj' : 'Repaso del día'} · {s.i + 1} de {s.preguntas.length}</span>
        <button type="button" onClick={salir} className="text-niebla normal-case tracking-normal">Salir</button>
      </div>
      {s.tipo === 'reloj' && !s.res && (
        <div className="h-2 overflow-hidden rounded-full bg-papel" aria-label={`Quedan ${Math.ceil(quedan / 1000)} segundos`}>
          <span className={`block h-full transition-[width] duration-100 ${quedan < 3000 ? 'bg-red-500' : 'bg-oro'}`} style={{ width: `${(quedan / RELOJ) * 100}%` }} />
        </div>
      )}
      <p className="font-display text-xl font-semibold leading-snug">{q.texto}</p>
      <div className="grid gap-2">
        {q.opciones.map((o, i) => (
          <button key={o} type="button" disabled={!!s.res || pendiente} onClick={() => responder(i)}
            className={`min-h-[52px] rounded-2xl border px-4 py-3 text-left text-sm transition ${s.res && o === s.res.correcta ? 'border-exito bg-exito/10 font-semibold' : 'border-linea bg-papel hover:border-vino'} disabled:cursor-default`}>
            {o}
          </button>
        ))}
      </div>
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {s.res && (
        <div className={`rounded-2xl p-4 text-sm ${s.res.acierto ? 'bg-exito/10' : 'bg-oro/15'}`}>
          <p className="font-semibold">{s.res.acierto ? 'Bien.' : s.res.tarde ? 'Se acabó el tiempo.' : 'No.'} {s.res.porque}</p>
          {!s.res.acierto && <p className="mt-1 text-niebla">{s.res.mejora}</p>}
          <button type="button" onClick={() => setS({ ...s, i: s.i + 1, res: null })} className="mt-3 min-h-[44px] rounded-full bg-tinta px-5 text-sm font-semibold text-white">
            {s.i + 1 < s.preguntas.length ? 'Siguiente' : 'Ver resultado'}
          </button>
        </div>
      )}
    </div>
  );
}

function Dinero({ d }: { d: DatosDinero }) {
  const [plan, setPlan] = useState(d.plan);
  const [n, setN] = useState({ carta: 2, local: 3, sala: 1, signature: 0, experience: 0 });
  const filas = [
    { k: 'carta', nombre: 'Carta QR · Carta', precio: d.precios.carta, cat: 'signatureQr', ud: 'locales' },
    { k: 'local', nombre: 'Carta QR · Local', precio: d.precios.local, cat: 'signatureQr', ud: 'locales' },
    { k: 'sala', nombre: 'Carta QR · Sala', precio: d.precios.sala, cat: 'signatureQr', ud: 'locales' },
    { k: 'signature', nombre: 'Signature (cuota Arranque)', precio: d.precios.signature, cat: 'signatureQr', ud: 'apps' },
    { k: 'experience', nombre: 'Experience (primer evento)', precio: d.precios.experience, cat: 'experienceAuditoria', ud: 'eventos' },
  ] as const;
  const r = d.reparto[plan];
  const cobrado = filas.reduce((s, f) => s + n[f.k] * f.precio, 0);
  const tuyo = filas.reduce((s, f) => s + (n[f.k] * f.precio * r[f.cat]) / 100, 0);
  return (
    <div className="space-y-4 rounded-[22px] border border-linea bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-niebla">Pon cuántos clientes tendrías en un mes y mira qué te queda.</p>
        <div className="flex rounded-full bg-papel p-1 text-sm">
          {(['vitalicia', 'pro'] as const).map((p) => (
            <button key={p} type="button" onClick={() => setPlan(p)} className={`min-h-[40px] rounded-full px-4 font-semibold ${plan === p ? 'bg-tinta text-white' : ''}`}>{p === 'vitalicia' ? 'Vitalicia' : 'Pro'}</button>
          ))}
        </div>
      </div>
      <div className="divide-y divide-linea">
        {filas.map((f) => (
          <div key={f.k} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0"><p className="text-sm font-semibold">{f.nombre}</p><p className="text-xs text-niebla">{eur(f.precio)} al mes sin IVA · te quedas el {r[f.cat]} %</p></div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={`Menos ${f.ud}`} onClick={() => setN({ ...n, [f.k]: Math.max(0, n[f.k] - 1) })} className="h-10 w-10 rounded-full bg-papel text-lg font-semibold">−</button>
              <span className="w-8 text-center font-semibold tabular-nums">{n[f.k]}</span>
              <button type="button" aria-label={`Más ${f.ud}`} onClick={() => setN({ ...n, [f.k]: Math.min(99, n[f.k] + 1) })} className="h-10 w-10 rounded-full bg-papel text-lg font-semibold">+</button>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-papel p-3"><p className="text-xs text-niebla">Cobras sin IVA</p><p className="text-xl font-semibold tabular-nums">{eur(cobrado)}</p></div>
        <div className="rounded-2xl bg-papel p-3"><p className="text-xs text-niebla">Tarifa de uso</p><p className="text-xl font-semibold tabular-nums">{eur(cobrado - tuyo)}</p></div>
        <div className="rounded-2xl bg-noche p-3 text-white"><p className="text-xs text-white/60">Te quedas</p><p className="text-xl font-semibold tabular-nums">{eur(tuyo)}</p></div>
      </div>
      <p className="text-xs text-niebla">Precios oficiales, sin IVA y antes de las comisiones de tu pasarela. Es un ejercicio para entender tu reparto, no una previsión: no se lo enseñes a un cliente como promesa.</p>
    </div>
  );
}

export default function EntrenadorDiario({ inicial, licenciado, dinero }: { inicial: Dias; licenciado: boolean; dinero: DatosDinero }) {
  const [dias, setDias] = useState(inicial);
  const [vista, setVista] = useState<'repaso' | 'reloj' | 'dinero'>('repaso');
  const [s, setS] = useState<Sesion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, empezar] = useTransition();

  const arrancar = (tipo: 'repaso' | 'reloj') => empezar(async () => {
    setError(null);
    const r = await empezarDiarioAction(tipo);
    if (r.error) { setError(r.error); return; }
    if (!r.token || !r.preguntas?.length) { setError('No hay tarjetas disponibles ahora mismo.'); return; }
    setS({ tipo, token: r.token, preguntas: r.preguntas, i: 0, bien: 0, res: null, fallos: [] });
  });

  const hechoHoy = dias.hoy >= 10;
  return (
    <section className="space-y-3" id="entrenador">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-2xl font-bold">Entrenador diario</h2>
        <p className="text-sm text-niebla">Racha: <b className="text-tinta">{dias.racha} {dias.racha === 1 ? 'día' : 'días'}</b> · Hoy: <b className="text-tinta">{Math.min(dias.hoy, 10)} de 10</b>{licenciado && <> · Para el certificado: <b className="text-tinta">{Math.min(dias.completos, 3)} de 3 días</b></>}</p>
      </div>
      <p className="text-sm text-niebla">Cinco minutos al día. Lo que fallas vuelve mañana; lo que aciertas, cada vez más tarde, hasta que no se te olvide.</p>
      {s ? <Ejercicio s={s} setS={setS} setDias={setDias} salir={() => setS(null)} /> : (
        <>
          <div className="grid grid-cols-3 gap-2 rounded-full bg-papel p-1 text-sm">
            {([['repaso', 'Repaso'], ['reloj', 'Contra reloj'], ['dinero', 'Tu dinero']] as const).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setVista(k)} className={`min-h-[44px] rounded-full font-semibold ${vista === k ? 'bg-tinta text-white' : ''}`}>{t}</button>
            ))}
          </div>
          {vista === 'dinero' ? <Dinero d={dinero} /> : (
            <div className="rounded-[22px] border border-linea bg-white p-5 sm:p-6">
              {vista === 'repaso' ? (
                <>
                  <p className="font-display text-xl font-semibold">{hechoHoy ? 'El repaso de hoy está hecho' : 'Tu repaso de hoy: 10 preguntas'}</p>
                  <p className="mt-1 text-sm text-niebla">{hechoHoy ? 'Puedes seguir practicando: cuenta igual para fijar lo que fallas.' : 'Primero salen las que fallaste otros días; después, nuevas. Al terminar ves qué repasar.'}</p>
                </>
              ) : (
                <>
                  <p className="font-display text-xl font-semibold">8 objeciones, 10 segundos cada una</p>
                  <p className="mt-1 text-sm text-niebla">Delante del dueño no hay tiempo de pensar. Si se acaba el reloj, cuenta como fallo.</p>
                </>
              )}
              {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button type="button" disabled={cargando} onClick={() => arrancar(vista)} className="mt-4 min-h-[48px] rounded-full bg-vino px-6 text-sm font-semibold text-white disabled:opacity-60" data-testid={`diario-${vista}`}>
                {cargando ? 'Preparando…' : vista === 'repaso' ? (hechoHoy ? 'Practicar más' : 'Empezar el repaso') : 'Empezar'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
