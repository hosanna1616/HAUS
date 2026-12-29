import 'server-only';

/** Which services have keys. Returns true/false only, never a key. */
export const configured = () => ({
  google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.NEXTAUTH_SECRET),
  chapa: !!process.env.CHAPA_SECRET_KEY,
  paypal: !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
});
