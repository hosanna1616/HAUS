'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useCart } from './CartProvider';
import { findProduct } from '@/lib/products';
import { cartTotal } from '@/lib/cart';
import { formatMoney } from '@/lib/money';

export default function CartDrawer() {
  const { items, open, setOpen, set } = useCart();
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement;
    closeRef.current?.focus();
    const key = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); back?.focus?.(); };
  }, [open, setOpen]);
  if (!open) return null;

  return (
    <>
      <div className="scrim" onClick={() => setOpen(false)} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your bag" data-lenis-prevent>
        <header>
          <h2>Your bag</h2>
          <button ref={closeRef} className="btn alt" onClick={() => setOpen(false)}>Close</button>
        </header>
        <div className="lines">
          {!items.length && <p className="muted">Your bag is empty.</p>}
          {items.map(({ id, qty }) => {
            const p = findProduct(id);
            return (
              <div className="line" key={id} data-line={id}>
                <div className="grow"><strong>{p.name}</strong><small>{formatMoney(p.price.USD, 'USD')} · {formatMoney(p.price.ETB, 'ETB')}</small></div>
                <div className="qty">
                  <button aria-label={`Remove one ${p.name}`} onClick={() => set(id, qty - 1)}>−</button>
                  <span>{qty}</span>
                  <button aria-label={`Add one ${p.name}`} onClick={() => set(id, qty + 1)}>+</button>
                </div>
              </div>
            );
          })}
        </div>
        {!!items.length && (
          <>
            <div className="total"><span>Total</span><span>{formatMoney(cartTotal(items, 'USD'), 'USD')} / {formatMoney(cartTotal(items, 'ETB'), 'ETB')}</span></div>
            <Link className="btn" href="/checkout" onClick={() => setOpen(false)}>Checkout</Link>
          </>
        )}
      </aside>
    </>
  );
}
