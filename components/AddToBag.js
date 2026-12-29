'use client';
import { useState } from 'react';
import { useCart } from './CartProvider';

export default function AddToBag({ id, className }) {
  const { add, ready, setOpen } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button className={className} disabled={!ready} data-add={id} onClick={() => {
      add(id);
      setAdded(true);
      setTimeout(() => setAdded(false), 1200);
      if (!document.getElementById('shop')) setOpen(true);
    }}>{added ? 'Added ✓' : 'Add to bag'}</button>
  );
}
