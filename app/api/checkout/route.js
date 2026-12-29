import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { appUrl } from '@/lib/env';
import { parseCheckout } from '@/lib/checkout-input';
import { configured } from '@/lib/config';
import { cartTotal } from '@/lib/cart';
import { CURRENCY } from '@/lib/products';
import { createOrder, setGatewayId, setStatus } from '@/lib/orders';
import { createPayPalOrder } from '@/lib/paypal';
import { initChapa } from '@/lib/chapa';

const fail = (error, status) => NextResponse.json({ error }, { status });

export async function POST(req) {
  const base = appUrl();
  if (req.headers.get('origin') !== new URL(base).origin) return fail('Request not allowed.', 403);
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return fail('Please sign in with Google first.', 401);

  const input = parseCheckout(await req.json().catch(() => null));
  if (input.error) return fail(input.error, 400);
  if (!configured()[input.provider]) return fail('That payment method is not available yet.', 503);

  const currency = CURRENCY[input.provider];
  const order = createOrder({
    email: session.user.email, provider: input.provider, currency,
    total: cartTotal(input.items, currency), items: input.items, customer: input.customer,
  });
  try {
    const orderUrl = `${base}/order/${order.ref}`;
    const pay = input.provider === 'paypal'
      ? await createPayPalOrder({ order, returnUrl: `${base}/api/paypal/return?ref=${order.ref}`, cancelUrl: `${base}/checkout?cancelled=1` })
      : await initChapa({ order, returnUrl: orderUrl, callbackUrl: `${base}/api/chapa/callback` });
    setGatewayId(order.ref, pay.id);
    return NextResponse.json({ url: pay.url, ref: order.ref });
  } catch (e) {
    console.error('checkout', order.ref, e.message);
    setStatus(order.ref, 'failed');
    return fail('The payment provider could not be reached. You have not been charged. Please try again.', 502);
  }
}
