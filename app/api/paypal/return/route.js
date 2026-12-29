import { NextResponse } from 'next/server';
import { appUrl } from '@/lib/env';
import { getOrder } from '@/lib/orders';
import { settle } from '@/lib/settle';

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const order = getOrder(q.get('ref') || '');
  if (!order || order.provider !== 'paypal' || order.gateway_id !== q.get('token'))
    return NextResponse.redirect(`${appUrl()}/checkout?error=1`);
  try { await settle(order.ref); }
  catch (e) { console.error('paypal return', order.ref, e.message); } // the order page retries
  return NextResponse.redirect(`${appUrl()}/order/${order.ref}`);
}
