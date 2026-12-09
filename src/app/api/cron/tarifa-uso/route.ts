import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { liquidarMes, mesAnterior } from '@/lib/tarifa-uso';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * Tarifa de uso de los licenciados (0136 · contrato de licencia v3, cláusula 5.3): días 1 a 5 de cada mes,
 * 07:00 UTC. Liquida el mes anterior; es idempotente, así que los días 2-5 solo recogen lo que falló el 1.
 * Protegido con CRON_SECRET (Vercel envía «Authorization: Bearer $CRON_SECRET»).
 */
export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return NextResponse.json({ error: 'No configurado' }, { status: 500 });
  const a = Buffer.from(request.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${secreto}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const mes = mesAnterior();
  const resultado = await liquidarMes(mes);
  return NextResponse.json({ mes, resultado });
}
