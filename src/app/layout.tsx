import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { site } from '@/config/site';
import { PREFERENCES_SCRIPT } from '@/lib/preferences';
import '@/styles/globals.css';

// Trimmed copies of Saira, Inter and JetBrains Mono, cut to the weights and widths the
// design uses (about 120 KB instead of 300 KB). Ranges and how to widen them: scripts/trim-fonts.py.
const saira = localFont({
  src: [
    { path: '../fonts/saira.woff2', weight: '600 800', style: 'normal' },
    { path: '../fonts/saira-italic.woff2', weight: '800 900', style: 'italic' },
  ],
  declarations: [{ prop: 'font-stretch', value: '100% 112%' }],
  variable: '--font-saira',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});
const inter = localFont({
  src: '../fonts/inter.woff2',
  weight: '400 700',
  variable: '--font-inter',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});
const jetbrains = localFont({
  src: '../fonts/jetbrains-mono.woff2',
  weight: '400 700',
  variable: '--font-jetbrains',
  display: 'swap',
  preload: false,
  fallback: ['ui-monospace', 'Consolas', 'monospace'],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | Car parts and styling in Pakistan`, template: `%s | ${site.shortName}` },
  description: site.description,
  openGraph: { type: 'website', siteName: site.name, locale: 'en_PK' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#050607', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-PK"
      className={`${saira.variable} ${inter.variable} ${jetbrains.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
