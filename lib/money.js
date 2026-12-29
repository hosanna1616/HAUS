export const toDecimal = minor => (minor / 100).toFixed(2);
export const toMinor = value => Math.round(Number(value) * 100);
export const formatMoney = (minor, currency) =>
  `${currency} ${(minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
