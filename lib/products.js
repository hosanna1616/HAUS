// Catalog. Prices are integers in minor units (cents / santim). Safe to import on client and server:
// the server always recomputes totals from this file and never trusts a price sent by the browser.
export const CURRENCY = { paypal: 'USD', chapa: 'ETB' };

export const PRODUCTS = [
  { id: 'ceremonial', tag: 'ORIGIN', name: 'Ceremonial Grade', note: 'Single Origin · Japan', tin: '0 0',
    price: { USD: 2800, ETB: 420000 }, description: 'Stone-ground, single-origin matcha for drinking straight. Smooth, sweet and deep green.' },
  { id: 'premium', tag: 'GRADE', name: 'Premium Grade', note: 'First Harvest · Japan', tin: '100% 0',
    price: { USD: 2200, ETB: 330000 }, description: 'First-harvest leaf with a fuller body. A good everyday bowl and a great latte.' },
  { id: 'vanilla', tag: 'FLAVOR', name: 'Vanilla Mist', note: 'Ceremonial Blend', tin: '0 100%',
    price: { USD: 2400, ETB: 360000 }, description: 'Ceremonial matcha blended with real vanilla for a soft, rounded cup.' },
  { id: 'gold', tag: 'BLEND', name: 'Gold Reserve', note: 'Stone Ground · Uji', tin: '100% 100%',
    price: { USD: 4000, ETB: 600000 }, description: 'Our reserve grind from Uji, milled slowly in small batches.' },
];

export const findProduct = id => PRODUCTS.find(p => p.id === id);
