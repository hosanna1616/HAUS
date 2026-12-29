'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SessionProvider } from 'next-auth/react';
import { addItem, setQty, normalizeItems } from '@/lib/cart';
import CartDrawer from './CartDrawer';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);
const KEY = 'haus-cart';

export default function Providers({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const read = () => {
      try { setItems(normalizeItems(JSON.parse(localStorage.getItem(KEY) || '[]'))); } catch {}
      setReady(true);
    };
    read();
    window.addEventListener('storage', read); // keep several tabs in step
    return () => window.removeEventListener('storage', read);
  }, []);

  const api = useMemo(() => {
    const update = fn => setItems(prev => {
      const next = fn(prev);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    return {
      add: id => update(prev => addItem(prev, id)),
      set: (id, qty) => update(prev => setQty(prev, id, qty)),
      clear: () => update(() => []),
    };
  }, []);

  return (
    <SessionProvider>
      <CartContext.Provider value={{ items, ready, open, setOpen, ...api }}>
        {children}
        <CartDrawer />
      </CartContext.Provider>
    </SessionProvider>
  );
}
