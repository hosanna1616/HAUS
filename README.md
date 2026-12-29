# Haus

Next.js shop for Haus matcha: scroll-animated home page, bag, Google sign-in, Chapa (ETB) and PayPal (USD).

## Run it

Needs Node 22.13 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run check:keys           # checks your PayPal and Chapa keys, charges nothing
npm run dev                  # http://localhost:3000
```

## Keys

| Service | Where | What to set up |
|---|---|---|
| Google | console.cloud.google.com, APIs & Services, Credentials | OAuth client (Web). Redirect URI: `<NEXTAUTH_URL>/api/auth/callback/google` |
| PayPal | developer.paypal.com, Apps & Credentials | Sandbox app first; set `PAYPAL_ENV=live` with live keys when ready |
| Chapa | Chapa dashboard | Test secret key first. Webhook URL `<NEXTAUTH_URL>/api/chapa/webhook` with a secret hash |

Keys live only in `.env.local` (git-ignored) or your host's environment settings.

Only payment methods with keys are shown at checkout. `tests/mocks` holds a fake gateway used by the automated
tests only; the site itself always calls the real PayPal and Chapa.

**Receiving money:** it goes to the account that owns the keys. Chapa live mode needs business documents
(licence, TIN, proof of address, ID). PayPal accounts registered in Ethiopia are reported not to be able to receive
payments; if so, leave the PayPal keys empty.

## Before going live

1. Set real prices in `lib/products.js` (amounts are in cents / santim). The current ones are placeholders.
2. Do one sandbox purchase with each provider. Chapa test mobile numbers include `0900123456`.
3. Host on a server with a persistent disk (VPS, or Railway/Render with a volume). Orders are stored in
   `.data/orders.db`; serverless hosts such as Vercel would lose them unless `lib/orders.js` is moved to a hosted database.
4. Set `NEXTAUTH_URL` to the https address. Chapa cannot call back to `localhost`.
5. Confirm you have the right to use the photos and videos in `public/media`. They were taken from the reference design.
6. Add the pages your business needs (delivery, refunds, privacy) and contact details.

## Orders

```bash
npm run orders           # paid orders and ones needing review
npm run orders -- --all
```

There are no order emails or admin screen. `review` means the gateway's amount or currency did not match the order.
Refunds are done in the PayPal or Chapa dashboard and are not reflected here.

## How payment is kept safe

- Totals are computed on the server from `lib/products.js`; browser prices are ignored.
- An order becomes `paid` only after the server asks PayPal or Chapa and the reference, amount and currency match
  (`lib/settle.js`). Callbacks and webhooks only trigger that check.
- PayPal money is captured when the buyer returns to the site. If they close the tab first, nothing is charged.

## Tests

```bash
npm test                 # unit and payment-route tests against a local mock gateway
npm run build
npm run test:e2e         # browser test of the whole shop (needs Chrome, or BROWSER=msedge)
npm run check:secrets    # no keys in the source or the browser bundle
```

The mock gateway does not replace a sandbox purchase with real PayPal and Chapa accounts.
