import { NextResponse } from 'next/server';
import { validChapaSignature } from '@/lib/chapa';
import { getOrder } from '@/lib/orders';
import { settle } from '@/lib/settle';

export async function POST(req) {
  const raw = await req.text();
  if (!validChapaSignature(raw, h => req.headers.get(h), process.env.CHAPA_WEBHOOK_SECRET))
    return NextResponse.json({ ok: false }, { status: 401 });
  let ref = '';
  try { ref = JSON.parse(raw).tx_ref || ''; } catch {}
  const order = getOrder(ref);
  if (order?.provider === 'chapa') {
    try { await settle(ref); } // re-verified with Chapa; the webhook body itself is not trusted
    catch (e) { console.error('chapa webhook', ref, e.message); return NextResponse.json({ ok: false }, { status: 502 }); }
  }
  return NextResponse.json({ ok: true });
}
