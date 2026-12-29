'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import AddToBag from './AddToBag';
import { formatMoney } from '@/lib/money';

export default function ShopCard({ product: p, className, delay }) {
  const [liked, setLiked] = useState(false);
  useEffect(() => { try { setLiked(localStorage.getItem(`haus-like-${p.id}`) === '1'); } catch {} }, [p.id]);
  const toggle = () => { setLiked(!liked); try { localStorage.setItem(`haus-like-${p.id}`, liked ? '0' : '1'); } catch {} };
  return (
    <article className={`card bz ${className}`} style={{ '--d': delay }}>
      <h4>{p.tag}</h4>
      <button className="heart" aria-pressed={liked} aria-label={`Favourite ${p.name}`} onClick={toggle}>
        <svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10a4.2 4.2 0 0 1 7.5-2.6A4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /></svg>
      </button>
      <div className="tin"><i style={{ backgroundPosition: p.tin }} /></div>
      <h5>{p.name}</h5>
      <p>{p.note}</p>
      <p className="price">{formatMoney(p.price.USD, 'USD')}</p>
      <div className="btns"><AddToBag id={p.id} /><Link href={`/product/${p.id}`}>Quick view</Link></div>
    </article>
  );
}
