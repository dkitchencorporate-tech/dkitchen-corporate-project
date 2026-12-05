import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { exigirAdmin } from '@/lib/guard-admin';
import { verDocumentoPrivado } from '@/lib/privado';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dia = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });

/** Central → Privado → un documento de la biblioteca privada (0133). Markdown sin HTML crudo. */
export default async function VerPrivado({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const jwt = await exigirAdmin();
  const { id } = await searchParams;
  const d = id && UUID.test(id) ? await verDocumentoPrivado(jwt, id).catch(() => null) : null;
  if (!d) notFound();
  const cuerpo = (d.contenido ?? '').replace(/^﻿?# .*\r?\n/, '');
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 text-carbon sm:p-6 lg:p-10">
      <Link href="/admin-dkitchen/privado#documento" className="text-sm font-medium text-vino">← Biblioteca privada</Link>
      <header className="rounded-[28px] bg-noche p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-oro first-letter:uppercase">{dia.format(new Date(`${d.fecha}T12:00:00Z`))} · privado</p>
        <h1 className="font-display mt-2 text-2xl font-semibold md:text-3xl">{d.titulo}</h1>
      </header>
      <article className="rounded-[28px] bg-white p-5 text-[15px] leading-relaxed sm:p-8 [&_a]:text-vino [&_a]:underline [&_blockquote]:mt-3 [&_blockquote]:border-l-4 [&_blockquote]:border-oro [&_blockquote]:pl-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_p]:mt-3 [&_table]:mt-4 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-acero [&_td]:p-2 [&_th]:border [&_th]:border-acero [&_th]:bg-crema [&_th]:p-2 [&_th]:text-left [&_ul]:mt-3">
        <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>{cuerpo}</ReactMarkdown>
      </article>
    </div>
  );
}
