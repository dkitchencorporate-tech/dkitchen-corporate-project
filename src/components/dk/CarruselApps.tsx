'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MODELOS, Marco, PantallaDesplazable } from './Modelos';
import { CURVA } from './Movimiento';

/**
 * Hero de la portada (15/12/2026, Alex): las apps propias que ya funcionan, en un
 * carrusel lateral (Seven Food Fries → Bokadipan → Wing Boss). Sustituye a la carta
 * QR del hero, que sigue en /qr (HeroQr usa DispositivoVivo).
 */
const ORDEN = ['sevenfood', 'bokadipan', 'wingboss'];
const APPS = ORDEN.map((id) => MODELOS.find((m) => m.id === id)!).filter(Boolean);
const PASO = 5200;

export default function CarruselApps({ ancho = 270 }: { ancho?: number }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const reducido = useReducedMotion();
  useEffect(() => {
    if (pausa || reducido) return;
    const t = setTimeout(() => setI((x) => (x + 1) % APPS.length), PASO);
    return () => clearTimeout(t);
  }, [i, pausa, reducido]);
  const ir = (n: number) => setI((n + APPS.length) % APPS.length);
  const activa = APPS[i];

  return (
    <div className="relative mx-auto w-full max-w-[520px] select-none" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
      <div className="relative mx-auto" style={{ height: ancho * 2.25 }}>
        {APPS.map((m, k) => {
          let d = k - i;
          if (d > 1) d -= APPS.length;
          if (d < -1) d += APPS.length;
          const centro = d === 0;
          return (
            <motion.div key={m.id} className="absolute left-1/2 top-0" style={{ width: ancho, marginLeft: -ancho / 2, zIndex: centro ? 3 : 1 }}
              animate={{ x: d * ancho * 0.62, scale: centro ? 1 : 0.8, opacity: centro ? 1 : 0.38, rotateY: d * -14, filter: centro ? 'blur(0px)' : 'blur(1.5px)' }}
              transition={{ duration: 0.9, ease: CURVA }}
              drag={centro ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25}
              onDragEnd={(_, info) => { if (info.offset.x < -50) ir(i + 1); else if (info.offset.x > 50) ir(i - 1); }}
              onClick={() => { if (!centro) ir(k); }}>
              <Marco><PantallaDesplazable id={m.id} alt={`App de ${m.nombre} en el móvil`} activa={centro} /></Marco>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-6 text-center">
        <motion.p key={activa.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: CURVA }}
          className="text-xs uppercase tracking-[0.22em]" style={{ color: activa.color }}>{activa.tipo}</motion.p>
        <motion.p key={activa.id + 'n'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.05, ease: CURVA }}
          className="font-display mt-1 text-2xl font-semibold">{activa.nombre}</motion.p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <button type="button" onClick={() => ir(i - 1)} aria-label="App anterior" className="rounded-full border border-white/15 px-3 py-1.5 text-sm hover:border-white/50">←</button>
          {APPS.map((m, k) => (
            <button key={m.id} type="button" onClick={() => ir(k)} aria-label={`Ver ${m.nombre}`}
              className={`h-1.5 rounded-full transition-all ${k === i ? 'w-8 bg-white' : 'w-3 bg-white/30 hover:bg-white/60'}`} />
          ))}
          <button type="button" onClick={() => ir(i + 1)} aria-label="App siguiente" className="rounded-full border border-white/15 px-3 py-1.5 text-sm hover:border-white/50">→</button>
        </div>
        <a href={activa.url} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-white/80 underline decoration-vino decoration-2 underline-offset-4 hover:text-white">Abrir {activa.nombre} en vivo ↗</a>
      </div>
    </div>
  );
}
