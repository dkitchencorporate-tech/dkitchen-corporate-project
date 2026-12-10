'use client';

import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { CURVA } from '@/components/dk/Movimiento';

/**
 * Portada de la licencia (10/12/2026, Alex: «pon ahí las apps, Seven Food y Wing Boss, pero que se vea como son»).
 * Dos móviles en perspectiva con las pantallas REALES de las apps en línea (capturadas el 10/12/2026): la cabecera
 * de cada app queda fija y su carta se desplaza sola. Cada móvil abre la app de verdad.
 */
const APPS = [
  { id: 'wingboss', nombre: 'Wing Boss', tipo: 'Alitas', url: 'https://wingboss.dkitchencorporate.es/', color: '#E0162B',
    pos: 'right-0 top-0 w-[50%]', giro: { rotateY: -16, rotateX: 5, rotate: 4 }, seg: 46, flota: 7.5 },
  { id: 'sevenfood', nombre: 'Seven Food Fries', tipo: 'Patatas cargadas', url: 'https://sevenfood.dkitchencorporate.es/', color: '#F5A30A',
    pos: 'left-0 top-[12%] z-10 w-[54%]', giro: { rotateY: 13, rotateX: 4, rotate: -3 }, seg: 40, flota: 9 },
] as const;

export default function AppsReales() {
  const quieto = useReducedMotion();
  return (
    <div className="mx-auto w-full max-w-[330px] sm:max-w-[430px] lg:max-w-[470px]">
      <div className="relative aspect-[1/1.32]" style={{ perspective: 1500 }}>
        <div aria-hidden="true" className="absolute inset-[-12%] rounded-full bg-[radial-gradient(closest-side,rgba(163,24,74,.42),transparent)] blur-2xl" />
        <div aria-hidden="true" className="absolute inset-x-[4%] bottom-[-4%] h-[16%] rounded-[50%] bg-black/50 blur-2xl" />
        {APPS.map((a, i) => (
          <motion.div key={a.id} className={`absolute ${a.pos}`} style={{ transformStyle: 'preserve-3d' }}
            initial={quieto ? false : { opacity: 0, y: 90, ...a.giro, rotateX: 24 }} animate={{ opacity: 1, y: 0, ...a.giro }}
            whileHover={quieto ? undefined : { rotateY: 0, rotateX: 0, rotate: 0, scale: 1.03 }} transition={{ duration: 1.1, delay: 0.15 + i * 0.15, ease: CURVA }}>
            <motion.div animate={quieto ? undefined : { y: [0, i ? -10 : 9, 0] }} transition={{ duration: a.flota, repeat: Infinity, ease: 'easeInOut' }}>
              <a href={a.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir la app de ${a.nombre} en otra pestaña`}
                className="block rounded-[15%/7%] p-[2px] shadow-[0_50px_90px_-24px_rgba(0,0,0,.85)] [background:linear-gradient(145deg,#7a7f8a,#1b1d22_35%,#0b0c0f_70%,#4a4e57)]">
                <span className="block rounded-[14.6%/6.8%] bg-obsidiana p-[3.2%]">
                  <span className="relative block aspect-[9/19.5] overflow-hidden rounded-[13%/6%] bg-black [container-type:size]">
                    <Image src={`/images/licencia/${a.id}-app.webp`} alt={`Carta de la app de ${a.nombre}, con fotos, precios y pedido directo`} width={600} height={4308} priority={i === 1}
                      sizes="(min-width:1024px) 250px, (min-width:640px) 230px, 180px" className="absolute inset-x-0 top-[11%] h-auto w-full motion-reduce:!animate-none" style={{ animation: `dk-app ${a.seg}s ease-in-out infinite alternate` }} />
                    {/* Barra de estado + cabecera de la propia app, fijas como en el móvil */}
                    <span className={`absolute inset-x-0 top-0 block pt-[9%] ${a.id === 'sevenfood' ? 'bg-white' : 'bg-[#0b0b0d]'}`}>
                      <Image src={`/images/licencia/${a.id}-cabecera.webp`} alt="" width={600} height={104} sizes="250px" className="h-auto w-full" />
                    </span>
                    <span aria-hidden="true" className="absolute left-1/2 top-[1.4%] h-[2.6%] w-[30%] -translate-x-1/2 rounded-full bg-black" />
                    <span aria-hidden="true" className="pointer-events-none absolute inset-0 animate-[reflejo_8s_ease-in-out_infinite] [background:linear-gradient(115deg,transparent_36%,rgba(255,255,255,.14)_48%,transparent_60%)] [background-size:250%_100%]" />
                  </span>
                </span>
              </a>
            </motion.div>
          </motion.div>
        ))}
      </div>
      <div className="relative z-20 mt-8 flex flex-wrap justify-center gap-2.5">
        {[APPS[1], APPS[0]].map((a) => (
          <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.07] px-4 text-sm font-semibold text-white backdrop-blur transition hover:border-white/50">
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: a.color }} />{a.nombre}<span aria-hidden="true" className="text-white/50">↗</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-white/50">Apps reales, hechas con DKitchen. Ábrelas y pruébalas como un cliente.</p>
    </div>
  );
}
