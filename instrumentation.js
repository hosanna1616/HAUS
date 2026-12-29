// Runs once when the server starts: says in the terminal what still needs a key.
export function register() {
  const missing = ['NEXTAUTH_URL', 'NEXTAUTH_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'CHAPA_SECRET_KEY',
    'PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'].filter(n => !process.env[n]);
  if (missing.length) console.warn(`\n[haus] Not set in .env.local: ${missing.join(', ')}\n`);
}
