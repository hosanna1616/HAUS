import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { addItem, setQty, normalizeItems, cartTotal, cartCount, MAX_QTY } from '@/lib/cart';
import { parseCheckout } from '@/lib/checkout-input';
import { loadOrder, nearestLoaded, connectionTier, FRAME_COUNT } from '@/lib/film';
import { toDecimal, toMinor, formatMoney } from '@/lib/money';
import { validChapaSignature } from '@/lib/chapa';

describe('cart', () => {
  it('adds, merges, updates and removes', () => {
    let items = addItem(addItem([], 'gold'), 'gold');
    items = addItem(items, 'premium');
    expect(items).toEqual([{ id: 'gold', qty: 2 }, { id: 'premium', qty: 1 }]);
    expect(cartCount(items)).toBe(3);
    expect(cartTotal(items, 'USD')).toBe(10200);
    expect(cartTotal(items, 'ETB')).toBe(1530000);
    expect(setQty(items, 'gold', 0)).toEqual([{ id: 'premium', qty: 1 }]);
  });
  it('drops unknown products, bad quantities and injected prices', () => {
    expect(normalizeItems([{ id: 'nope', qty: 1 }, { id: 'gold', qty: -5 }, { id: 'gold', qty: 1.5 }, null])).toEqual([]);
    expect(normalizeItems([{ id: 'gold', qty: 999, price: 1 }])).toEqual([{ id: 'gold', qty: MAX_QTY }]);
    expect(normalizeItems('junk')).toEqual([]);
  });
});

describe('checkout input', () => {
  const ok = { provider: 'chapa', items: [{ id: 'gold', qty: 1 }], customer: { name: 'Abebe Kebede', phone: '0912 345 678', address: 'Bole', city: 'Addis Ababa' } };
  it('accepts a valid order', () => expect(parseCheckout(ok).customer.phone).toBe('0912345678'));
  it.each([
    [{ ...ok, provider: 'bitcoin' }], [{ ...ok, provider: '__proto__' }], [{ ...ok, items: [] }],
    [{ ...ok, customer: {} }], [{ ...ok, customer: { ...ok.customer, phone: '+12025550123' } }], [null],
  ])('rejects bad input %#', body => expect(parseCheckout(body).error).toBeTruthy());
  it('allows an international phone with PayPal', () =>
    expect(parseCheckout({ ...ok, provider: 'paypal', customer: { ...ok.customer, phone: '+12025550123' } }).error).toBeUndefined());
});

describe('money', () => {
  it('converts exactly', () => {
    expect(toDecimal(2800)).toBe('28.00');
    expect(toMinor('28.00')).toBe(2800);
    expect(toMinor(4200)).toBe(420000);
    expect(formatMoney(420000, 'ETB')).toBe('ETB 4,200.00');
  });
});

describe('film loading', () => {
  it('loads a coarse pass first and every frame once', () => {
    const order = loadOrder(FRAME_COUNT);
    expect(order.slice(0, 3)).toEqual([0, 16, 32]);
    expect(new Set(order).size).toBe(FRAME_COUNT);
    expect(order).toHaveLength(FRAME_COUNT);
    expect(loadOrder(FRAME_COUNT, 4).length).toBeLessThan(FRAME_COUNT / 3);
  });
  it('falls back to the closest loaded frame', () => {
    const f = [null, 'a', null, null, 'b'];
    expect(nearestLoaded(f, 3)).toBe(4);
    expect(nearestLoaded(f, 2)).toBe(1);
    expect(nearestLoaded([null, null], 0)).toBe(-1);
  });
  it('picks a tier from the connection', () => {
    expect(connectionTier(undefined)).toBe('full');
    expect(connectionTier({ effectiveType: '2g' })).toBe('lite');
    expect(connectionTier({ effectiveType: '4g', saveData: true })).toBe('lite');
    expect(connectionTier({ effectiveType: '3g' })).toBe('slow');
  });
});

describe('security helpers', () => {
  const raw = '{"tx_ref":"haus-1","status":"success"}';
  const sign = v => createHmac('sha256', 's3cret').update(v).digest('hex');
  const header = h => name => h[name];
  it('accepts only correctly signed Chapa webhooks', () => {
    expect(validChapaSignature(raw, header({ 'x-chapa-signature': sign(raw) }), 's3cret')).toBe(true);
    expect(validChapaSignature(raw, header({ 'chapa-signature': sign('s3cret') }), 's3cret')).toBe(true);
    expect(validChapaSignature(raw, header({ 'x-chapa-signature': sign('other') }), 's3cret')).toBe(false);
    expect(validChapaSignature(raw, header({}), 's3cret')).toBe(false);
    expect(validChapaSignature(raw, header({ 'x-chapa-signature': sign(raw) }), '')).toBe(false);
  });
});
