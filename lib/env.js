import 'server-only';

export function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const appUrl = () => required('NEXTAUTH_URL').replace(/\/+$/, '');

