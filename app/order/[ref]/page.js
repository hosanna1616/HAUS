import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerSession } from 'next-auth';
import Nav from '@/components/Nav';
import ClearCart from '@/components/ClearCart';
import { authOptions } from '@/lib/auth';
import { getOrder } from '@/lib/orders';
import { settle } from '@/lib/settle';
import { findProduct } from '@/lib/products';
import { formatMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your order | Haus', robots: { index: false } };

const TEXT = {
  paid: ['Payment received', 'Thank you. We will prepare your order.'],
  pending: ['Waiting for confirmation', 'The payment provider has not confirmed this payment yet. Check again in a moment.'],
  failed: ['Payment failed', 'This order was not paid. Your bag is saved, so you can try again.'],
  review: ['We are checking this payment', 'The payment did not match the order exactly. We will contact you. Please do not pay again.'],
};

export default async function OrderPage({ params }) {
  const { ref } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return (
      <>
        <Nav solid />
        <main className="page">
          <h1>Your order</h1>
          <p>Sign in with the Google account you used to pay.</p>
          <a className="btn" href={`/api/auth/signin?callbackUrl=${encodeURIComponent(`/order/${ref}`)}`}>Sign in</a>
        </main>
      </>
    );
  }
  let order = getOrder(ref);
  if (!order || order.email !== session.user.email) notFound();
  if (order.status !== 'paid') {
    try { order = await settle(ref); }
    catch (e) { console.error('order page', ref, e.message); }
  }
  const [title, message] = TEXT[order.status];
  return (
    <>
      <Nav solid />
      <main className="page" data-status={order.status}>
        <h1>{title}</h1>
        <p>{message}</p>
        <p className="muted">Order {order.ref}</p>
        <div>
          {order.items.map(i => (
            <div className="line" key={i.id}><div className="grow"><strong>{findProduct(i.id)?.name ?? i.id}</strong><small>× {i.qty}</small></div></div>
          ))}
        </div>
        <div className="total"><span>Total</span><span>{formatMoney(order.total, order.currency)}</span></div>
        {order.status === 'paid' && <ClearCart />}
        {order.status === 'pending' && <a className="btn" href={`/order/${order.ref}`}>Check again</a>}
        {order.status === 'failed' && <Link className="btn" href="/checkout">Try again</Link>}
        <Link className="btn alt" href="/">Back to the shop</Link>
      </main>
    </>
  );
}
