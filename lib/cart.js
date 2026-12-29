import { findProduct } from './products';

export const MAX_QTY = 20;

/** Keeps only known products with a whole quantity of 1..MAX_QTY; merges duplicates. */
export function normalizeItems(raw) {
  if (!Array.isArray(raw)) return [];
  const merged = new Map();
  for (const it of raw.slice(0, 100)) {
    const id = it?.id, qty = it?.qty;
    if (typeof id !== 'string' || !findProduct(id) || !Number.isInteger(qty) || qty < 1) continue;
    merged.set(id, Math.min(MAX_QTY, (merged.get(id) || 0) + qty));
  }
  return [...merged].map(([id, qty]) => ({ id, qty }));
}

export function addItem(items, id, qty = 1) {
  return normalizeItems([...items, { id, qty }]);
}

export function setQty(items, id, qty) {
  if (qty < 1) return items.filter(i => i.id !== id);
  return normalizeItems(items.map(i => (i.id === id ? { id, qty: Math.min(MAX_QTY, qty) } : i)));
}

export const cartCount = items => items.reduce((n, i) => n + i.qty, 0);

export function cartTotal(items, currency) {
  return items.reduce((sum, i) => sum + findProduct(i.id).price[currency] * i.qty, 0);
}
