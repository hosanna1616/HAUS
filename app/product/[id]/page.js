import Link from 'next/link';
import { notFound } from 'next/navigation';
import Nav from '@/components/Nav';
import AddToBag from '@/components/AddToBag';
import { PRODUCTS, findProduct } from '@/lib/products';
import { formatMoney } from '@/lib/money';

export const generateStaticParams = () => PRODUCTS.map(p => ({ id: p.id }));

export default async function ProductPage({ params }) {
  const p = findProduct((await params).id);
  if (!p) notFound();
  return (
    <>
      <Nav solid />
      <main className="page">
        <div className="tinbig" style={{ backgroundPosition: p.tin }} role="img" aria-label={`${p.name} tin`} />
        <h1>{p.name}</h1>
        <p className="muted">{p.note}</p>
        <p>{p.description}</p>
        <p><strong>{formatMoney(p.price.USD, 'USD')}</strong> · {formatMoney(p.price.ETB, 'ETB')}</p>
        <AddToBag id={p.id} className="btn" />
        <Link className="btn alt" href="/">Back to the shop</Link>
      </main>
    </>
  );
}
