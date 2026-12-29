import 'server-only';
import { required } from './env';
import { toDecimal } from './money';
import { findProduct } from './products';

const base = () =>
  process.env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

async function token() {
  const auth = Buffer.from(`${required('PAYPAL_CLIENT_ID')}:${required('PAYPAL_CLIENT_SECRET')}`).toString('base64');
  const res = await fetch(`${base()}/v1/oauth2/token`, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`PayPal auth failed (${res.status})`);
  return (await res.json()).access_token;
}

async function api(path, { method = 'GET', body, requestId } = {}) {
  const res = await fetch(`${base()}${path}`, {
    method, cache: 'no-store', signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json',
      ...(requestId && { 'PayPal-Request-Id': requestId }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`PayPal ${method} ${path} failed (${res.status}) ${data?.details?.[0]?.issue || data?.name || ''}`);
    err.issue = data?.details?.[0]?.issue;
    throw err;
  }
  return data;
}

export async function createPayPalOrder({ order, returnUrl, cancelUrl }) {
  const money = minor => ({ currency_code: order.currency, value: toDecimal(minor) });
  const data = await api('/v2/checkout/orders', {
    method: 'POST', requestId: `${order.ref}-create`,
    body: {
      intent: 'CAPTURE',
      purchase_units: [{
        reference_id: order.ref, custom_id: order.ref,
        amount: { ...money(order.total), breakdown: { item_total: money(order.total) } },
        items: order.items.map(i => ({
          name: `Haus ${findProduct(i.id).name}`, quantity: String(i.qty),
          unit_amount: money(findProduct(i.id).price[order.currency]),
        })),
      }],
      payment_source: { paypal: { experience_context: {
        brand_name: 'HAUS', user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING',
        return_url: returnUrl, cancel_url: cancelUrl,
      } } },
    },
  });
  const url = data.links?.find(l => l.rel === 'payer-action' || l.rel === 'approve')?.href;
  if (!data.id || !url) throw new Error('PayPal did not return an approval link');
  return { id: data.id, url };
}

export const getPayPalOrder = id => api(`/v2/checkout/orders/${encodeURIComponent(id)}`);

export const capturePayPalOrder = (id, ref) =>
  api(`/v2/checkout/orders/${encodeURIComponent(id)}/capture`, { method: 'POST', requestId: `${ref}-capture`, body: {} });
