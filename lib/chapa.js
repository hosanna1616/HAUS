import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { required } from './env';
import { toDecimal } from './money';

const base = () => 'https://api.chapa.co';
const headers = () => ({ Authorization: `Bearer ${required('CHAPA_SECRET_KEY')}`, 'Content-Type': 'application/json' });

export async function initChapa({ order, callbackUrl, returnUrl }) {
  const [first, ...rest] = order.customer.name.split(/\s+/);
  const res = await fetch(`${base()}/v1/transaction/initialize`, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(30000), headers: headers(),
    body: JSON.stringify({
      amount: toDecimal(order.total), currency: order.currency, tx_ref: order.ref,
      email: order.email, first_name: first, last_name: rest.join(' ') || first,
      ...(/^0[79]\d{8}$/.test(order.customer.phone) && { phone_number: order.customer.phone }),
      callback_url: callbackUrl, return_url: returnUrl,
      customization: { title: 'Haus Matcha', description: `Order ${order.ref}` },
    }),
  });
  const data = await res.json().catch(() => ({}));
  const url = data?.data?.checkout_url;
  if (!res.ok || !url) throw new Error(`Chapa initialize failed (${res.status}) ${JSON.stringify(data?.message ?? '')}`);
  return { id: order.ref, url };
}

/** Returns the transaction record, or null when Chapa has no result for it yet. */
export async function verifyChapa(ref) {
  const res = await fetch(`${base()}/v1/transaction/verify/${encodeURIComponent(ref)}`, {
    cache: 'no-store', signal: AbortSignal.timeout(20000), headers: headers(),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status >= 500) throw new Error(`Chapa verify failed (${res.status})`);
  return res.ok && body?.data ? body.data : null;
}

const hmac = (secret, payload) => createHmac('sha256', secret).update(payload).digest('hex');
const same = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Chapa documents two headers: HMAC of the payload (x-chapa-signature) and HMAC of the secret (chapa-signature). */
export function validChapaSignature(rawBody, getHeader, secret) {
  if (!secret) return false;
  const x = getHeader('x-chapa-signature');
  if (x) {
    if (same(x, hmac(secret, rawBody))) return true;
    try { if (same(x, hmac(secret, JSON.stringify(JSON.parse(rawBody))))) return true; } catch {}
  }
  return same(getHeader('chapa-signature'), hmac(secret, secret));
}
