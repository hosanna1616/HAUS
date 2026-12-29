import Nav from '@/components/Nav';
import SignInButton from '@/components/SignInButton';
import { configured } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in | Haus', robots: { index: false } };

export default async function SignInPage({ searchParams }) {
  const { error, callbackUrl } = await searchParams;
  const ready = configured().google;
  return (
    <>
      <Nav solid />
      <main className="page">
        <h1>Sign in</h1>
        {!ready && <p className="notice">Google sign-in is not set up on this site yet.</p>}
        {ready && error && <p className="notice" role="alert">Google sign-in did not complete. Please try again.</p>}
        {ready && <SignInButton callbackUrl={typeof callbackUrl === 'string' ? callbackUrl : '/'} />}
      </main>
    </>
  );
}
