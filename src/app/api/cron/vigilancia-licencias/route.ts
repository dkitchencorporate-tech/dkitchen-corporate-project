/**
 * Vigilancia diaria de licenciados (0142 · vercel.json, 05:00 UTC): comprueba contra Stripe que cada cuenta sigue
 * conectada y puede cobrar, y manda a Dirección el resumen de incidencias e impagos. Protegido con CRON_SECRET.
 */
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { vigilarLicencias } from '@/lib/vigilancia-licencias';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return NextResponse.json({ error: 'No configurado' }, { status: 500 });
  const a = Buffer.from(request.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${secreto}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return NextResponse.json(await vigilarLicencias());
}
