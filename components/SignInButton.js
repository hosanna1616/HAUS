'use client';
import { signIn } from 'next-auth/react';

export default function SignInButton({ callbackUrl }) {
  return <button className="btn" onClick={() => signIn('google', { callbackUrl })}>Sign in with Google</button>;
}
