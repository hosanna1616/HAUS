import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import { startGateway } from '../mocks/gateway.mjs';
import { redirectGateways } from '../mocks/redirect.mjs';

const session = { current: null };
vi.mock('next-auth', () => ({ getServerSession: async () => session.current }));

const APP = 'http://localhost:3000';
let gw, checkout, paypalReturn, callback, webhook, orders;

beforeAll(async () => {
  gw = await startGateway();
  redirectGateways(gw.url);
  Object.assign(process.env, { GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', NEXTAUTH_SECRET: 'x' });
  Object.assign(process.env, {
    NEXTAUTH_URL: APP, ORDERS_DB: join(mkdtempSync(join(tmpdir(), 'haus-')), 'o.db'),
    PAYPAL_CLIENT_ID: 'test-client', PAYPAL_CLIENT_SECRET: 'test-secret',
    CHAPA_SECRET_KEY: 'mock-chapa-key', CHAPA_WEBHOOK_SECRET: 'hook',
  });
  checkout = (await import('@/app/api/checkout/route')).POST;
  paypalReturn = (await import('@/app/api/paypal/return/route')).GET;
  callback = (await import('@/app/api/chapa/callback/route')).GET;
  webhook = (await import('@/app/api/chapa/webhook/route')).POST;
  orders = await import('@/lib/orders');
});
afterAll(() => gw.close());
beforeEach(() => {
  session.current = { user: { email: 'buyer@example.com' } };
  Object.assign(gw.knobs, { captureAmount: null, verifyAmount: null, declineCapture: false, down: false });
});

const body = provider => ({
  provider, items: [{ id: 'gold', qty: 2, price: 1 }], total: 1,
  customer: { name: 'Abebe Kebede', phone: '0912345678', address: 'Bole', city: 'Addis Ababa' },
});
const post = (b, origin = APP) => checkout(new Request(`${APP}/api/checkout`, { method: 'POST', headers: { origin }, body: JSON.stringify(b) }));
const start = async provider => (await post(body(provider))).json();
const approve = url => fetch(`${url}&do=1`, { redirect: 'manual' });
const back = (ref, token) => paypalReturn(new Request(`${APP}/api/paypal/return?ref=${ref}&token=${token}`));
const tokenOf = url => new URL(url).searchParams.get('token');

describe('checkout route', () => {
  it('refuses outsiders, guests and empty bags', async () => {
    expect((await post(body('paypal'), 'https://evil.example')).status).toBe(403);
    session.current = null;
    expect((await post(body('paypal'))).status).toBe(401);
    session.current = { user: { email: 'buyer@example.com' } };
    expect((await post({ ...body('paypal'), items: [] })).status).toBe(400);
  });
  it('computes the price on the server', async () => {
    const { ref, url } = await start('paypal');
    expect(orders.getOrder(ref)).toMatchObject({ total: 8000, currency: 'USD', status: 'pending' });
    expect(gw.paypal.get(tokenOf(url)).body.purchase_units[0].amount.value).toBe('80.00');
    const c = await start('chapa');
    expect(gw.chapa.get(c.ref).body).toMatchObject({ amount: '12000.00', currency: 'ETB', tx_ref: c.ref });
  });
  it('refuses a payment method that has no keys', async () => {
    const key = process.env.CHAPA_SECRET_KEY;
    delete process.env.CHAPA_SECRET_KEY;
    expect((await post(body('chapa'))).status).toBe(503);
    process.env.CHAPA_SECRET_KEY = key;
  });
  it('reports a gateway outage without charging', async () => {
    gw.knobs.down = true;
    for (const p of ['paypal', 'chapa']) expect((await post(body(p))).status).toBe(502);
  });
});

describe('PayPal', () => {
  it('captures after approval and marks paid, once', async () => {
    const { ref, url } = await start('paypal');
    await approve(url);
    const res = await back(ref, tokenOf(url));
    expect(res.headers.get('location')).toBe(`${APP}/order/${ref}`);
    expect(orders.getOrder(ref).status).toBe('paid');
    await back(ref, tokenOf(url));
    expect(orders.getOrder(ref).status).toBe('paid');
    expect(gw.log.filter(l => l.includes(`${tokenOf(url)}/capture`))).toHaveLength(1);
  });
  it('stays unpaid when the buyer has not approved', async () => {
    const { ref, url } = await start('paypal');
    await back(ref, tokenOf(url));
    expect(orders.getOrder(ref).status).toBe('pending');
  });
  it('rejects a token from another order', async () => {
    const a = await start('paypal'), b = await start('paypal');
    await approve(b.url);
    const res = await back(a.ref, tokenOf(b.url));
    expect(res.headers.get('location')).toContain('/checkout?error=1');
    expect(orders.getOrder(a.ref).status).toBe('pending');
  });
  it('flags a wrong amount and records a decline', async () => {
    const a = await start('paypal'); await approve(a.url);
    gw.knobs.captureAmount = '0.01'; await back(a.ref, tokenOf(a.url));
    expect(orders.getOrder(a.ref).status).toBe('review');
    gw.knobs.captureAmount = null; gw.knobs.declineCapture = true;
    const b = await start('paypal'); await approve(b.url); await back(b.ref, tokenOf(b.url));
    expect(orders.getOrder(b.ref).status).toBe('failed');
  });
});

describe('Chapa', () => {
  const cb = ref => callback(new Request(`${APP}/api/chapa/callback?trx_ref=${ref}&status=success`));
  const hook = (raw, secret = 'hook') => webhook(new Request(`${APP}/api/chapa/webhook`, {
    method: 'POST', body: raw, headers: { 'x-chapa-signature': createHmac('sha256', secret).update(raw).digest('hex') },
  }));

  it('does not trust a forged success callback', async () => {
    const { ref } = await start('chapa');
    expect((await cb(ref)).status).toBe(200);
    expect(orders.getOrder(ref).status).toBe('pending');
  });
  it('marks paid only after Chapa verifies', async () => {
    const { ref } = await start('chapa');
    gw.chapa.get(ref).status = 'success';
    await cb(ref);
    expect(orders.getOrder(ref)).toMatchObject({ status: 'paid', gateway_ref: `CH-${ref}` });
  });
  it('flags a wrong amount and records a failure', async () => {
    const a = await start('chapa'); gw.chapa.get(a.ref).status = 'success'; gw.knobs.verifyAmount = 1;
    await cb(a.ref);
    expect(orders.getOrder(a.ref).status).toBe('review');
    const b = await start('chapa'); gw.chapa.get(b.ref).status = 'failed'; await cb(b.ref);
    expect(orders.getOrder(b.ref).status).toBe('failed');
  });
  it('handles signed webhooks and rejects unsigned ones', async () => {
    const { ref } = await start('chapa'); gw.chapa.get(ref).status = 'success';
    const raw = JSON.stringify({ event: 'charge.success', tx_ref: ref, status: 'success' });
    expect((await hook(raw, 'wrong')).status).toBe(401);
    expect(orders.getOrder(ref).status).toBe('pending');
    expect((await hook(raw)).status).toBe(200);
    expect(orders.getOrder(ref).status).toBe('paid');
  });
  it('asks Chapa to retry when verification is down', async () => {
    const { ref } = await start('chapa'); gw.knobs.down = true;
    expect((await cb(ref)).status).toBe(502);
    expect(orders.getOrder(ref).status).toBe('pending');
  });
});
