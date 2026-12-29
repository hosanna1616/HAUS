import Nav from '@/components/Nav';
import CheckoutForm from '@/components/CheckoutForm';
import { configured } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Checkout | Haus' };

export default function CheckoutPage() {
  const { google, chapa, paypal } = configured();
  return (
    <>
      <Nav solid />
      <main className="page"><h1>Checkout</h1><CheckoutForm signInReady={google} providers={[chapa && 'chapa', paypal && 'paypal'].filter(Boolean)} /></main>
    </>
  );
}
