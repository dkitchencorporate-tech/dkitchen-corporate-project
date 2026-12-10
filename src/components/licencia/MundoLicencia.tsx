import Link from 'next/link';
import { ENTRADA_COMPLETA } from '@/lib/puertas';

/**
 * «Dos mundos, mismo dominio» (09/12/2026, decisión de Alex): las páginas de la licencia
 * (Agencia DKitchen) llevan su propia cabecera, su propio pie y su propia ayuda. La marca
 * `data-mundo="licencia"` oculta con CSS (sin parpadeo, desde el servidor) la barra, el pie,
 * el chat, el WhatsApp y la ventana de salida de la web de restaurantes (globals.css).
 * Y a la inversa: la web de restaurantes no enlaza a la licencia en ningún sitio.
 */
export default function MundoLicencia({ volver = '/emprende' }: { volver?: string }) {
  return (
    <>
      <span data-mundo="licencia" hidden />
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-noche/85 text-white backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3.5 md:px-8">
          <Link href={volver} className="font-display text-lg font-bold tracking-tight md:text-xl">
            Agencia D<span className="text-oro">Kitchen</span>
          </Link>
          <nav className="flex items-center gap-1 text-[13px] md:gap-2 md:text-sm">
            <Link href="/emprende#planes" className="hidden rounded-full px-3 py-2 text-white/75 hover:text-white sm:inline-block">Planes</Link>
            <a href="#solicitud-emprende" className="rounded-full px-3 py-2 text-white/75 hover:text-white">Dudas</a>
            <a href={ENTRADA_COMPLETA.agencia} className="rounded-full border border-white/20 px-3.5 py-2 font-semibold hover:border-white/50">Entrar</a>
          </nav>
        </div>
      </header>
    </>
  );
}

/** Pie propio de la licencia: legal, contrato y contacto. Nada de restaurantes. */
export function PieLicencia() {
  return (
    <footer className="bg-tinta text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.5fr_1fr_1fr] md:px-8">
        <div>
          <p className="font-display text-2xl font-bold">Agencia D<span className="text-oro">Kitchen</span></p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/60">Licencia para vender apps a restaurantes con tu propia cartera de clientes. Formación, herramientas y soporte desde el primer día.</p>
          <a href="#solicitud-emprende" className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm hover:border-white/40">Pregúntanos antes de empezar</a>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">La licencia</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/emprende#planes" className="text-white/70 hover:text-white">Planes y precios</Link></li>
            <li><a href="/documentos/contrato?modelo=licencia" target="_blank" rel="noopener" className="text-white/70 hover:text-white">Contrato de licencia</a></li>
            <li><a href={ENTRADA_COMPLETA.agencia} className="text-white/70 hover:text-white">Entrar en Mi Agencia</a></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Legal</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/aviso-legal" className="text-white/70 hover:text-white">Aviso legal</Link></li>
            <li><Link href="/privacy" className="text-white/70 hover:text-white">Privacidad</Link></li>
            <li><Link href="/terms" className="text-white/70 hover:text-white">Términos</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-6 py-5 text-xs text-white/45 md:px-8">© {new Date().getFullYear()} DKitchen Corporate · España · Precios de la licencia con IVA incluido · <a href="mailto:dkitchen@dkitchencorporate.es" className="hover:text-white">dkitchen@dkitchencorporate.es</a></p>
      </div>
    </footer>
  );
}
