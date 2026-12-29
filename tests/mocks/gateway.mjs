// A local stand-in for the PayPal (Orders v2) and Chapa APIs, used only by the tests.
import { createServer } from 'node:http';

export async function startGateway(port = 0) {
  const paypal = new Map(), chapa = new Map(), log = [];
  const knobs = { captureAmount: null, verifyAmount: null, declineCapture: false, down: false };
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const url = new URL(req.url, 'http://x');
    const self = `http://127.0.0.1:${server.address().port}`;
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    const html = body => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(`<!doctype html><title>Mock gateway</title>${body}`); };
    const go = to => { res.writeHead(302, { Location: to }); res.end(); };
    if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
    log.push(`${req.method} ${url.pathname}`);
    if (knobs.down) return send(503, { message: 'down' });
    const auth = req.headers.authorization || '';

    if (url.pathname === '/v1/oauth2/token')
      return auth === `Basic ${Buffer.from('test-client:test-secret').toString('base64')}` ? send(200, { access_token: 'tok' }) : send(401, {});
    if (url.pathname.startsWith('/v2/')) {
      if (auth !== 'Bearer tok') return send(401, {});
      if (req.method === 'POST' && url.pathname === '/v2/checkout/orders') {
        const body = JSON.parse(raw), id = `PP${paypal.size + 1}`;
        paypal.set(id, { id, status: 'PAYER_ACTION_REQUIRED', body });
        return send(200, { id, status: 'PAYER_ACTION_REQUIRED', links: [{ rel: 'payer-action', href: `${self}/paypal/approve?token=${id}` }] });
      }
      const [, , , , id, action] = url.pathname.split('/');
      const o = paypal.get(id);
      if (!o) return send(404, {});
      const unit = o.body.purchase_units[0];
      const view = () => ({ id, status: o.status, purchase_units: [{ reference_id: unit.reference_id, ...(o.capture && { payments: { captures: [o.capture] } }) }] });
      if (action === 'capture') {
        if (o.status === 'COMPLETED') return send(422, { details: [{ issue: 'ORDER_ALREADY_CAPTURED' }] });
        if (o.status !== 'APPROVED') return send(422, { details: [{ issue: 'ORDER_NOT_APPROVED' }] });
        if (knobs.declineCapture) return send(422, { details: [{ issue: 'INSTRUMENT_DECLINED' }] });
        o.status = 'COMPLETED';
        o.capture = { id: `CAP-${id}`, status: 'COMPLETED', amount: { currency_code: unit.amount.currency_code, value: knobs.captureAmount || unit.amount.value } };
      }
      return send(200, view());
    }
    if (url.pathname === '/paypal/approve') {
      const o = paypal.get(url.searchParams.get('token'));
      const ctx = o.body.payment_source.paypal.experience_context;
      if (url.searchParams.get('do') !== '1')
        return html(`<h1>Mock PayPal</h1><a id="pay" href="?token=${o.id}&do=1">Pay Now</a> <a id="cancel" href="${ctx.cancel_url}">Cancel</a>`);
      o.status = 'APPROVED';
      const back = new URL(ctx.return_url);
      back.searchParams.set('token', o.id); back.searchParams.set('PayerID', 'BUYER');
      return go(back.href);
    }

    if (url.pathname.startsWith('/v1/transaction/')) {
      if (auth !== 'Bearer mock-chapa-key') return send(401, { message: 'Invalid API Key' });
      if (url.pathname.endsWith('/initialize')) {
        const body = JSON.parse(raw);
        if (body.customization.title.length > 16 || !body.amount || !body.tx_ref) return send(400, { message: 'bad request' });
        chapa.set(body.tx_ref, { body, status: 'pending' });
        return send(200, { status: 'success', data: { checkout_url: `${self}/chapa/pay?ref=${body.tx_ref}` } });
      }
      const ref = url.pathname.split('/').pop(), t = chapa.get(ref);
      if (!t || t.status === 'pending') return send(404, { status: 'failed', message: 'Transaction not found', data: null });
      return send(200, { status: 'success', data: { tx_ref: ref, status: t.status, currency: t.body.currency, amount: knobs.verifyAmount || Number(t.body.amount), reference: `CH-${ref}` } });
    }
    if (url.pathname === '/chapa/pay') {
      const ref = url.searchParams.get('ref'), t = chapa.get(ref), act = url.searchParams.get('do');
      if (!act) return html(`<h1>Mock Chapa</h1><a id="pay" href="?ref=${ref}&do=success">Pay Now</a> <a id="fail" href="?ref=${ref}&do=failed">Fail</a>`);
      t.status = act;
      await fetch(`${t.body.callback_url}?trx_ref=${ref}&status=${act}`).catch(() => {});
      return go(t.body.return_url);
    }
    send(404, {});
  });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${server.address().port}`, paypal, chapa, log, knobs,
    close: () => new Promise(r => { server.closeAllConnections(); server.close(r); }),
  };
}
