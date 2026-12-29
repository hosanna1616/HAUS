import { Rammetto_One, Outfit, DM_Sans } from 'next/font/google';
import Providers from '@/components/CartProvider';
import './globals.css';

// next/font downloads these at build time and serves them from this site.
const display = Rammetto_One({ weight: '400', subsets: ['latin'], variable: '--display', display: 'swap' });
const logo = Outfit({ weight: '500', subsets: ['latin'], variable: '--logo', display: 'swap' });
const body = DM_Sans({ subsets: ['latin'], variable: '--body', display: 'swap' });

export const metadata = { title: 'Haus: Stone-ground matcha', description: 'Stone-ground matcha from Japan, delivered.' };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#FAF6F3' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${logo.variable} ${body.variable}`}>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
