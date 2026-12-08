import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { UserMenu } from '@/components/auth/user-menu';
import { tr } from '@/i18n/tr';

export const metadata: Metadata = {
  title: { default: tr.brand, template: `%s · ${tr.brand}` },
  description: tr.tagline,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const showDevBanner = process.env.APP_ENV !== 'production';
  return (
    <html lang="tr">
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#icerik"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
        >
          İçeriğe geç
        </a>
        {showDevBanner && (
          <div className="bg-turquoise-50 px-4 py-2 text-center text-sm text-navy-800" role="note">
            {tr.devBanner}
          </div>
        )}
        <header className="bg-navy-900 text-white">
          <nav
            aria-label="Ana menü"
            className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4"
          >
            <Link href="/" className="text-xl font-bold tracking-tight">
              OTO<span className="text-turquoise-500">CHECK</span>
            </Link>
            <ul className="flex items-center gap-6 text-sm">
              <li>
                <Link href="/" className="hover:text-turquoise-100">
                  {tr.nav.home}
                </Link>
              </li>
              <li>
                <Link href="/durum" className="hover:text-turquoise-100">
                  {tr.nav.status}
                </Link>
              </li>
              <UserMenu />
            </ul>
          </nav>
        </header>
        <main id="icerik" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
          {children}
        </main>
        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {tr.brand}
        </footer>
      </body>
    </html>
  );
}
