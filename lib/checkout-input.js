import { normalizeItems } from './cart';
import { CURRENCY } from './products';

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max) : '');

/** Validates a checkout request body. Returns { error } or { provider, items, customer }. */
export function parseCheckout(body) {
  const provider = body?.provider;
  if (!Object.hasOwn(CURRENCY, provider)) return { error: 'Choose a payment method.' };
  const items = normalizeItems(body.items);
  if (!items.length) return { error: 'Your bag is empty.' };
  const c = body.customer || {};
  const customer = {
    name: clean(c.name, 80), phone: clean(c.phone, 20).replace(/[\s-]/g, ''),
    address: clean(c.address, 160), city: clean(c.city, 60),
  };
  if (!customer.name || !customer.address || !customer.city) return { error: 'Enter your name, address and city.' };
  if (!/^\+?\d{9,15}$/.test(customer.phone)) return { error: 'Enter a valid phone number.' };
  if (provider === 'chapa' && !/^0[79]\d{8}$/.test(customer.phone))
    return { error: 'Chapa needs an Ethiopian number like 09xxxxxxxx or 07xxxxxxxx.' };
  return { provider, items, customer };
}
