import 'server-only';
import { getPayPalOrder, capturePayPalOrder } from './paypal';
import { verifyChapa } from './chapa';
import { getOrder, setStatus } from './orders';
import { toMinor } from './money';

// The ONLY place an order can become paid. It asks the gateway directly and checks reference,
// currency and amount; nothing sent by the browser or in a callback body is trusted. Safe to repeat.

async function settlePayPal(order) {
  if (!order.gateway_id) return order;
  let pp = await getPayPalOrder(order.gateway_id);
  if (pp.purchase_units?.[0]?.reference_id !== order.ref) return setStatus(order.ref, 'review');
  if (pp.status === 'APPROVED') {
    try { pp = await capturePayPalOrder(order.gateway_id, order.ref); }
    catch (e) {
      if (e.issue === 'INSTRUMENT_DECLINED') return setStatus(order.ref, 'failed');
      if (e.issue !== 'ORDER_ALREADY_CAPTURED') throw e;
      pp = await getPayPalOrder(order.gateway_id);
    }
  }
  const cap = pp.purchase_units?.[0]?.payments?.captures?.[0];
  if (!cap) return order;
  if (cap.status === 'DECLINED' || cap.status === 'FAILED') return setStatus(order.ref, 'failed', cap.id);
  if (cap.status !== 'COMPLETED') return order;
  const ok = cap.amount?.currency_code === order.currency && toMinor(cap.amount?.value) === order.total;
  return setStatus(order.ref, ok ? 'paid' : 'review', cap.id);
}

async function settleChapa(order) {
  const tx = await verifyChapa(order.ref);
  if (!tx) return order;
  const status = String(tx.status || '').toLowerCase();
  if (status.startsWith('failed')) return setStatus(order.ref, 'failed', tx.reference);
  if (status !== 'success') return order;
  const ok = tx.tx_ref === order.ref && tx.currency === order.currency && toMinor(tx.amount) === order.total;
  return setStatus(order.ref, ok ? 'paid' : 'review', tx.reference);
}

export async function settle(ref) {
  const order = getOrder(ref);
  if (!order || order.status === 'paid') return order;
  return order.provider === 'paypal' ? settlePayPal(order) : settleChapa(order);
}
