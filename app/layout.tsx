import type { Metadata, Viewport } from 'next';
import { Caveat, Cormorant_Garamond, EB_Garamond, Homemade_Apple } from 'next/font/google';
import './globals.css';

const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['500'], variable: '--font-display' });
const hand = Caveat({ subsets: ['latin'], weight: ['500'], variable: '--font-hand' });
const granny = Homemade_Apple({ subsets: ['latin'], weight: ['400'], variable: '--font-granny' });
const body = EB_Garamond({ subsets: ['latin'], weight: ['400'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'Sage - The Guardian Fairy',
  description: 'A forest that is forgetting itself.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#1F2A1C' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable} ${granny.variable}`}>
      <body>{children}</body>
    </html>
  );
}
