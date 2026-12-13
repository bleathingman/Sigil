import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { THEME_COOKIE, parseTheme } from '@/lib/theme';
import './globals.css';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-sans',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Sigil — Licensing for Luau scripts', template: '%s · Sigil' },
  description:
    'Keys, device binding, protected script delivery and honest security for Luau script publishers.',
};

export const viewport: Viewport = {
  themeColor: '#0e0e0d',
  colorScheme: 'dark light',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" data-theme={theme} className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        {children}
        <Toaster theme={theme} />
      </body>
    </html>
  );
}
