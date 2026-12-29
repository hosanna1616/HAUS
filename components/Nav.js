'use client';
import Link from 'next/link';
import { signIn, signOut, useSession } from 'next-auth/react';
import { useCart } from './CartProvider';
import { cartCount } from '@/lib/cart';

export default function Nav({ solid = false }) {
  const { data: session, status } = useSession();
  const { items, setOpen } = useCart();
  const count = cartCount(items);
  return (
    <header className={solid ? 'nav solid' : 'nav'}>
      <Link className="logo" href="/">HAUS</Link>
      <div className="r">
        {session?.user && <span className="who">{session.user.name}</span>}
        {status !== 'loading' && (session
          ? <button className="signin" onClick={() => signOut()}>Sign out</button>
          : <button className="signin" onClick={() => signIn('google')}>Sign in with Google</button>)}
        <button className="bag" aria-label={`Bag, ${count} items`} onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24"><path d="M5.5 9h13l-1.2 11h-10.6z" /><path d="M8.7 9V7.2a3.3 3.3 0 0 1 6.6 0V9" /><path d="M6 13.2h12" /></svg>
          {count > 0 && <b>{count}</b>}
        </button>
      </div>
    </header>
  );
}
