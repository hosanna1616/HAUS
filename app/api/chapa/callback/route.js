import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/orders';
import { settle } from '@/lib/settle';

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const order = getOrder(q.get('trx_ref') || q.get('tx_ref') || '');
  if (!order || order.provider !== 'chapa') return NextResponse.json({ ok: false }, { status: 404 });
  try { await settle(order.ref); }
  catch (e) { console.error('chapa callback', order.ref, e.message); return NextResponse.json({ ok: false }, { status: 502 }); }
  return NextResponse.json({ ok: true });
}
