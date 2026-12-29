'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { useCart } from './CartProvider';
import { findProduct, CURRENCY } from '@/lib/products';
import { cartTotal } from '@/lib/cart';
import { formatMoney } from '@/lib/money';

const OPTIONS = [
  { id: 'chapa', label: 'Chapa (Ethiopia)', hint: 'Telebirr, CBE Birr, M-Pesa, cards. Charged in ETB.' },
  { id: 'paypal', label: 'PayPal', hint: 'PayPal balance or card. Charged in USD.' },
];

export default function CheckoutForm({ providers, signInReady }) {
  const options = OPTIONS.filter(o => providers.includes(o.id));
  const { status } = useSession();
  const { items, ready, set } = useCart();
  const [provider, setProvider] = useState(providers[0] || 'chapa');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has('cancelled')) setNotice('Payment cancelled. You have not been charged and your bag is saved.');
    if (q.has('error')) setNotice('We could not match that payment to an order. If you were charged, contact us.');
    const back = () => setBusy(false); // the browser's Back button restores this page from cache
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  async function pay(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    const customer = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, items, customer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'Something went wrong. Please try again.');
      window.location.assign(data.url);
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'No connection. Check your internet and try again.' : err.message);
      setBusy(false);
    }
  }

  if (!ready || status === 'loading') return <p className="muted">Loading your bag…</p>;
  if (!items.length) return <><p>Your bag is empty.</p><Link className="btn" href="/">Back to the shop</Link></>;
  const currency = CURRENCY[provider];
  if (!signInReady || !options.length) return <p className="notice">Online payment is not set up on this site yet. Your bag is saved.</p>;

  return (
    <>
      {notice && <p className="notice">{notice}</p>}
      <div>
        {items.map(({ id, qty }) => (
          <div className="line" key={id}>
            <div className="grow"><strong>{findProduct(id).name}</strong><small>× {qty}</small></div>
            <span>{formatMoney(findProduct(id).price[currency] * qty, currency)}</span>
            <button className="btn alt" onClick={() => set(id, 0)}>Remove</button>
          </div>
        ))}
      </div>
      <div className="total"><span>Total</span><span data-total>{formatMoney(cartTotal(items, currency), currency)}</span></div>
      {status !== 'authenticated' ? (
        <>
          <p>Sign in to pay, so your order is saved to your account.</p>
          <button className="btn" onClick={() => signIn('google', { callbackUrl: '/checkout' })}>Sign in with Google</button>
        </>
      ) : (
        <form className="page" style={{ padding: 0 }} onSubmit={pay}>
          {options.map(o => (
            <label className="choice" key={o.id}>
              <input type="radio" name="provider-choice" value={o.id} checked={provider === o.id} onChange={() => setProvider(o.id)} />
              <span>{o.label}<small>{o.hint}</small></span>
            </label>
          ))}
          <label className="field">Full name<input name="name" autoComplete="name" required maxLength={80} /></label>
          <label className="field">Phone<input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={20}
            placeholder={provider === 'chapa' ? '0912345678' : '+251912345678'} /></label>
          <label className="field">Delivery address<input name="address" autoComplete="street-address" required maxLength={160} /></label>
          <label className="field">City and country<input name="city" autoComplete="address-level2" required maxLength={60} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Opening payment…' : `Pay ${formatMoney(cartTotal(items, currency), currency)}`}</button>
        </form>
      )}
    </>
  );
}
