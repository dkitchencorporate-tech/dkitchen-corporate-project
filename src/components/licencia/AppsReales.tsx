'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { CURVA } from '@/components/dk/Movimiento';
import { Marco, MODELOS, PantallaDesplazable } from '@/components/dk/Modelos';

/**
 * Portada de la licencia (10/12/2026, Alex: «los mockups igual que en la zona Dark Kitchen de la web de venta»).
 * Son los mismos: el marco y la pantalla salen de dk/Modelos, con la web completa de cada app moviéndose sola.
 * En ordenador también se desliza dentro. En el móvil se toca y se abre en grande: si el dedo moviera la pantalla
 * del móvil, se quedaría atrapado en plena portada. Sin botones de compra de restaurante (dos mundos).
 */
const APPS = MODELOS.filter((m) => m.id === 'sevenfood' || m.id === 'wingboss');

export default function AppsReales() {
  const [abierto, setAbierto] = useState<string | null>(null);
  const m = APPS.find((x) => x.id === abierto);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(null); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', tecla); };
  }, [abierto]);
  return (
    <div className="mx-auto w-fit lg:mx-0 lg:justify-self-end">
      <div className="flex justify-center gap-5 [zoom:.68] min-[400px]:[zoom:.76] sm:gap-8 sm:[zoom:1] lg:gap-5 lg:[zoom:.88] xl:[zoom:1]">
        {APPS.map((x, i) => (
          <motion.div key={x.id} className="w-[220px]" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15 + i * 0.12, ease: CURVA }}>
            <div className="relative">
              <Marco><PantallaDesplazable id={x.id} alt={`App de ${x.nombre} en el móvil`} /></Marco>
              <button type="button" onClick={() => setAbierto(x.id)} aria-label={`Abrir ${x.nombre} en grande`} className="absolute inset-0 z-10 rounded-[46px] lg:hidden" />
            </div>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-8 lg:gap-5">
        {APPS.map((x) => (
          <div key={x.id} className="text-center">
            <p className="font-display text-base font-semibold sm:text-lg">{x.nombre}</p>
            <p className="hidden text-xs text-white/50 lg:block">Desliza dentro del móvil</p>
            <div className="mt-2 flex flex-col items-center">
              <button type="button" onClick={() => setAbierto(x.id)} className="min-h-[44px] w-full max-w-[200px] rounded-full border border-white/20 px-3 text-sm font-semibold transition-colors hover:border-white/50">Abrir en grande</button>
              <a href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center text-sm font-medium text-white/70 hover:text-white">Ver app real ↗</a>
            </div>
          </div>
        ))}
      </div>
      {m && createPortal(
        <div className="fixed inset-0 z-[200] flex justify-center bg-black/75 backdrop-blur-sm sm:p-6" onClick={() => setAbierto(null)}>
          <motion.div role="dialog" aria-modal="true" aria-label={m.nombre} onClick={(e) => e.stopPropagation()} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45, ease: CURVA }}
            className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-black text-white sm:rounded-[32px]">
            <div className="flex items-center justify-between bg-tinta px-5 py-3 text-sm"><span>{m.nombre} · así la ve quien pide</span><button type="button" onClick={() => setAbierto(null)} className="min-h-[40px] rounded-full bg-white/10 px-4 font-semibold">Cerrar</button></div>
            <div className="relative flex-1"><PantallaDesplazable id={m.id} alt={`App de ${m.nombre}`} activa={false} /></div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4 pt-10">
              <a href={m.url} target="_blank" rel="noopener noreferrer" className="block rounded-full bg-white py-4 text-center text-[15px] font-semibold text-tinta shadow-lg">Abrir la app real ↗</a>
            </div>
          </motion.div>
        </div>, document.body,
      )}
    </div>
  );
}
