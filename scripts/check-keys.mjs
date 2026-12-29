// Checks your real keys against the real gateways. With sandbox / test keys it also creates one test payment
// for each and prints the link so you can pay it with test details. No real money moves.
// Run: npm run check:keys
const env = process.env;
let bad = 0;
const report = (name, ok, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${detail}`); };
const site = (env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');

for (const n of ['NEXTAUTH_URL', 'NEXTAUTH_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) report(`${n} is set`, !!env[n]);
if (env.GOOGLE_CLIENT_ID) report('Google client ID format', env.GOOGLE_CLIENT_ID.endsWith('.apps.googleusercontent.com'));

if (env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET) {
  const live = env.PAYPAL_ENV === 'live';
  const base = live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  try {
    const r = await fetch(`${base}/v1/oauth2/token`, {
      method: 'POST', body: 'grant_type=client_credentials',
      headers: { Authorization: `Basic ${Buffer.from(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    report(`PayPal ${live ? 'live' : 'sandbox'} login`, r.ok, `(HTTP ${r.status})`);
    if (r.ok && !live) {
      const o = await fetch(`${base}/v2/checkout/orders`, {
        method: 'POST', headers: { Authorization: `Bearer ${(await r.json()).access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ amount: { currency_code: 'USD', value: '1.00' } }],
          payment_source: { paypal: { experience_context: { return_url: site, cancel_url: site } } } }),
      });
      const d = await o.json();
      const link = d.links?.find(l => l.rel === 'payer-action' || l.rel === 'approve')?.href;
      report('PayPal sandbox order', !!link, link || `(HTTP ${o.status}) ${d.name || ''}`);
    }
  } catch (e) { report('PayPal reachable', false, e.message); }
} else console.log('--   PayPal not set up (checkout hides it)');

if (env.CHAPA_SECRET_KEY) {
  const headers = { Authorization: `Bearer ${env.CHAPA_SECRET_KEY}`, 'Content-Type': 'application/json' };
  try {
    if (env.CHAPA_SECRET_KEY.startsWith('CHASECK_TEST')) {
      const r = await fetch('https://api.chapa.co/v1/transaction/initialize', {
        method: 'POST', headers,
        body: JSON.stringify({ amount: '10.00', currency: 'ETB', tx_ref: `haus-check-${Date.now()}`, return_url: site,
          customization: { title: 'Haus Matcha', description: 'Key check' } }),
      });
      const d = await r.json().catch(() => ({}));
      report('Chapa test payment', !!d.data?.checkout_url, d.data?.checkout_url || `(HTTP ${r.status}) ${JSON.stringify(d.message)}`);
    } else {
      // Live key: only ask about a made-up reference, so nothing is created. 401 would mean a bad key.
      const r = await fetch('https://api.chapa.co/v1/transaction/verify/haus-key-check', { headers });
      report('Chapa live key accepted', r.status !== 401 && r.status < 500, `(HTTP ${r.status})`);
    }
  } catch (e) { report('Chapa reachable', false, e.message); }
} else console.log('--   Chapa not set up (checkout hides it)');
process.exit(bad ? 1 : 0);
