// Test processes only. Sends PayPal and Chapa requests to the local fake gateway.
const HOSTS = /^https:\/\/(api-m\.sandbox\.paypal\.com|api-m\.paypal\.com|api\.chapa\.co)/;

export function redirectGateways(target) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => real(typeof input === 'string' ? input.replace(HOSTS, target) : input, init);
}

if (process.env.TEST_GATEWAY) redirectGateways(process.env.TEST_GATEWAY);
