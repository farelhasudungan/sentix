import type { Viewport } from 'next';
import { Geist, Geist_Mono, Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { Providers } from '@/context/Providers';
import '@/styles/globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
});

const interDisplay = Inter({
  subsets: ['latin'],
  variable: '--font-inter-display',
});

export const metadata = {
  title: 'Sentix — On-Chain Options Trading on Base',
  description:
    'Clarity-first crypto options trading on Base powered by Thetanuts. Visual strike & range selection, defined-risk payoffs, and real-time portfolio analytics.',
  keywords: 'crypto options, Base, DeFi, options trading, Thetanuts, spreads, butterflies, condors',
  openGraph: {
    title: 'Sentix — On-Chain Options Trading on Base',
    description:
      'Visual options trading terminal on Base with live charts, defined-risk payoff simulation, and on-chain settlement.',
    type: 'website',
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('sentix_theme_v2');
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${interDisplay.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased selection:bg-[#306aff]/20 selection:text-[var(--ink)]">
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
