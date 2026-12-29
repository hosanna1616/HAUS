// End-to-end test: production build + local mock gateways + a real browser.
// Run `npm run build` first, then `npm run test:e2e`. Set BROWSER=msedge to use Edge.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { encode } from 'next-auth/jwt';
import { startGateway } from '../mocks/gateway.mjs';

const PORT = 3100, APP = `http://localhost:${PORT}`, SECRET = 'e2e-only-secret-not-used-anywhere-else';
const SHOTS = 'tests/e2e/shots';
mkdirSync(SHOTS, { recursive: true });

const gw = await startGateway();
const env = {
  ...process.env, NEXT_TELEMETRY_DISABLED: '1',
  // test process only: send the gateway calls to the fake gateway
  NODE_OPTIONS: `--import ${new URL('../mocks/redirect.mjs', import.meta.url).href}`, TEST_GATEWAY: gw.url, NEXTAUTH_URL: APP, NEXTAUTH_SECRET: SECRET,
  GOOGLE_CLIENT_ID: 'e2e-client.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'e2e-google-secret-value',
  PAYPAL_CLIENT_ID: 'test-client', PAYPAL_CLIENT_SECRET: 'test-secret',
  CHAPA_SECRET_KEY: 'mock-chapa-key', CHAPA_WEBHOOK_SECRET: 'hook-secret-value',
  ORDERS_DB: join(mkdtempSync(join(tmpdir(), 'haus-e2e-')), 'orders.db'),
};
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', d => { serverLog += d; });
server.stderr.on('data', d => { serverLog += d; });

let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser;

async function open({ signedIn = false, viewport = { width: 1440, height: 900 }, mobile = false, connection } = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
  if (connection) await ctx.addInitScript(c => Object.defineProperty(navigator, 'connection', { get: () => c }), connection);
  if (signedIn) {
    const value = await encode({ token: { name: 'Test Buyer', email: 'buyer@example.com' }, secret: SECRET });
    await ctx.addCookies([{ name: 'next-auth.session-token', value, url: APP, httpOnly: true, sameSite: 'Lax' }]);
  }
  const page = await ctx.newPage();
  page.problems = []; page.requested = [];
  page.on('pageerror', e => page.problems.push(e.message));
  page.on('console', m => m.type() === 'error' && page.problems.push(m.text()));
  page.on('response', r => { if (r.status() >= 400) page.problems.push(`${r.status()} ${r.url()}`); });
  page.on('request', r => page.requested.push(new URL(r.url()).pathname));
  return page;
}
const scrollTo = async (page, y) => { await page.evaluate(v => window.scrollTo(0, v), y); await sleep(1800); };
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function fillAndPay(page, provider) {
  await page.goto(`${APP}/checkout`);
  await page.check(`input[value=${provider}]`);
  await page.fill('input[name=name]', 'Abebe Kebede');
  await page.fill('input[name=phone]', '0912345678');
  await page.fill('input[name=address]', 'Bole Road 12');
  await page.fill('input[name=city]', 'Addis Ababa, Ethiopia');
  await page.click('form button.btn');
  await page.waitForURL(u => u.href.startsWith(gw.url));
}
const orderStatus = async page => { await page.waitForSelector('main[data-status]'); return page.getAttribute('main', 'data-status'); };
const bagLabel = page => page.getAttribute('.bag', 'aria-label');
const addFromProduct = async (page, id) => {
  await page.goto(`${APP}/product/${id}`);
  await page.click(`[data-add=${id}]:not([disabled])`);
  await page.waitForSelector('.drawer');
};

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await sleep(500); }
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });

  for (const [label, opts] of [['desktop', {}], ['phone', { viewport: { width: 390, height: 844 }, mobile: true }], ['tablet', { viewport: { width: 768, height: 1024 }, mobile: true }]]) {
    console.log(`\n-- home page, ${label}`);
    const page = await open(opts);
    await page.goto(APP, { waitUntil: 'load' });
    await sleep(4000);
    const h = page.viewportSize().height;
    await shot(page, `${label}-1-hero`);
    check(`${label}: hero video plays`, await page.evaluate(() => { const v = document.getElementById('loop1'); return !v.paused && v.currentTime > 0; }));
    await scrollTo(page, h * .42);
    check(`${label}: film is drawn on scroll`, await page.evaluate(() => document.getElementById('cf').style.opacity === '1'));
    await shot(page, `${label}-2-grind`);
    await scrollTo(page, h * 1.45); await sleep(2500);
    await shot(page, `${label}-3-pour`);
    await scrollTo(page, h * 2.45);
    await shot(page, `${label}-4-sip`);
    await scrollTo(page, h * 3);
    await sleep(1200);
    check(`${label}: shop is revealed`, await page.evaluate(() => document.getElementById('shop').classList.contains('live')));
    await shot(page, `${label}-5-shop`);
    check(`${label}: no sideways scrolling`, await overflow(page) <= 0);
    await page.click('[data-add=ceremonial]');
    await page.waitForFunction(() => document.querySelector('.bag').getAttribute('aria-label') === 'Bag, 1 items');
    check(`${label}: add to bag from the shop card`, true);
    check(`${label}: no console or network errors`, !page.problems.length, page.problems.slice(0, 4).join(' | '));
    await page.context().close();
  }

  console.log('\n-- bag');
  {
    const page = await open();
    await addFromProduct(page, 'gold');
    await page.click('[aria-label="Add one Gold Reserve"]');
    check('quantity goes up', await bagLabel(page) === 'Bag, 2 items');
    await page.reload(); await page.waitForFunction(() => document.querySelector('.bag').getAttribute('aria-label') === 'Bag, 2 items');
    check('bag survives a reload', true);
    await page.click('.bag'); await page.click('[aria-label="Remove one Gold Reserve"]'); await page.click('[aria-label="Remove one Gold Reserve"]');
    check('item can be removed', await bagLabel(page) === 'Bag, 0 items');
    await page.keyboard.press('Escape');
    check('Escape closes the bag', !(await page.$('.drawer')));
    await page.context().close();
  }

  console.log('\n-- Google sign-in');
  {
    const page = await open();
    let target = '';
    await page.route('https://accounts.google.com/**', r => { target = r.request().url(); r.fulfill({ contentType: 'text/html', body: 'google' }); });
    await addFromProduct(page, 'premium');
    await page.goto(`${APP}/checkout`);
    check('guest sees sign-in instead of a pay form', !(await page.$('form')));
    await page.click('main >> text=Sign in with Google');
    await page.waitForURL(/accounts\.google\.com/, { timeout: 30000 }).catch(() => {});
    const u = target ? new URL(target) : null;
    check('button sends the visitor to Google', !!u && u.searchParams.get('client_id') === env.GOOGLE_CLIENT_ID);
    check('redirect URI is correct', u?.searchParams.get('redirect_uri') === `${APP}/api/auth/callback/google`);
    const r = await fetch(`${APP}/api/checkout`, { method: 'POST', headers: { origin: APP }, body: '{}' });
    check('checkout API refuses guests', r.status === 401);
    await page.context().close();
  }

  for (const provider of ['paypal', 'chapa']) {
    console.log(`\n-- ${provider} payment`);
    const page = await open({ signedIn: true, viewport: { width: 390, height: 844 }, mobile: true });
    await addFromProduct(page, 'gold');
    await page.goto(`${APP}/checkout`);
    await page.check(`input[value=${provider}]`);
    const total = await page.textContent('[data-total]');
    check('total uses the right currency', total === (provider === 'paypal' ? 'USD 40.00' : 'ETB 6,000.00'), total);
    await shot(page, `checkout-${provider}`);
    check('checkout fits a phone', await overflow(page) <= 0);

    await fillAndPay(page, provider);
    await page.click('#pay');
    await page.waitForURL(/\/order\//);
    check('successful payment shows as paid', await orderStatus(page) === 'paid');
    await page.waitForFunction(() => document.querySelector('.bag').getAttribute('aria-label') === 'Bag, 0 items');
    check('bag is emptied after payment', true);
    await shot(page, `paid-${provider}`);
    const orderUrl = page.url();
    const stranger = await open();
    await stranger.goto(orderUrl);
    check('order is hidden from signed-out visitors', !(await stranger.textContent('body')).includes('Payment received'));
    await stranger.context().close();

    await addFromProduct(page, 'vanilla');
    await fillAndPay(page, provider);
    if (provider === 'paypal') {
      await page.click('#cancel');
      await page.waitForURL(/cancelled=1/);
      await page.waitForSelector('.notice');
      check('cancel returns to checkout with the bag kept', await bagLabel(page) === 'Bag, 1 items');
    } else {
      await page.click('#fail');
      await page.waitForURL(/\/order\//);
      check('failed payment is not marked paid', await orderStatus(page) === 'failed');
      check('bag is kept after a failed payment', await bagLabel(page) === 'Bag, 1 items');
    }
    check('no console or network errors', !page.problems.length, page.problems.slice(0, 4).join(' | '));
    await page.context().close();
  }

  console.log('\n-- slow connection (400 kbit/s, 400 ms delay, phone)');
  {
    const page = await open({ viewport: { width: 390, height: 844 }, mobile: true });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 25_000 });
    const t0 = Date.now();
    await page.goto(APP, { waitUntil: 'commit' });
    await page.waitForFunction(() => { const h = document.querySelector('h1'); return h && getComputedStyle(h).opacity > .9; }, null, { timeout: 60000 });
    const headline = (Date.now() - t0) / 1000;
    await page.waitForFunction(() => { const i = document.getElementById('still1'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 60000 });
    const picture = (Date.now() - t0) / 1000;
    check('headline is visible quickly', headline < 10, `${headline.toFixed(1)} s`);
    check('hero picture is visible quickly', picture < 12, `${picture.toFixed(1)} s`);
    await page.context().close();
  }
  {
    const page = await open({ viewport: { width: 390, height: 844 }, mobile: true, connection: { saveData: true, effectiveType: '2g' } });
    await page.goto(APP); await sleep(5000);
    const videos = page.requested.filter(p => p.endsWith('.mp4')).length;
    const film = page.requested.filter(p => p.startsWith('/media/film/')).length;
    check('data saver skips the videos', videos === 0, `${videos} requested`);
    check('data saver loads only a light film', film > 0 && film <= 34, `${film} frames`);
    await page.context().close();
  }

  console.log('\n-- secrets');
  {
    const page = await open({ signedIn: true });
    const bodies = [];
    page.on('response', r => { if (/text|json|javascript/.test(r.headers()['content-type'] || '')) bodies.push(r.text().catch(() => '')); });
    await page.goto(`${APP}/checkout`, { waitUntil: 'networkidle' });
    await page.goto(APP, { waitUntil: 'networkidle' });
    const all = (await Promise.all(bodies)).join('\n');
    const leaked = [SECRET, env.GOOGLE_CLIENT_SECRET, env.PAYPAL_CLIENT_SECRET, env.CHAPA_SECRET_KEY, env.CHAPA_WEBHOOK_SECRET].filter(s => all.includes(s));
    check('no secret is sent to the browser', bodies.length > 5 && !leaked.length, `${bodies.length} responses scanned`);
    await page.context().close();
  }
} catch (e) {
  check('test run completed', false, e.stack);
} finally {
  await browser?.close();
  server.kill();
  await gw.close();
}
if (failures) console.log(`\nServer log:\n${serverLog.slice(-3000)}`);
console.log(`\n${failures ? `${failures} FAILED` : 'All end-to-end checks passed'}`);
process.exit(failures ? 1 : 0);
