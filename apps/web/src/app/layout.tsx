import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { dictionaries } from '@/i18n/dictionaries';
import { LocaleProvider } from '@/i18n/locale-provider';
import { getLocale } from '@/i18n/server';
import { AppProviders } from '@/providers/app-providers';
import './globals.css';

const archivo = Archivo({
  subsets: ['latin', 'vietnamese'],
  axes: ['wdth'],
  variable: '--font-archivo',
});

export async function generateMetadata(): Promise<Metadata> {
  return dictionaries[await getLocale()].meta;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={archivo.variable}>
      <body className="flex min-h-screen flex-col bg-stone font-sans text-ink antialiased">
        <LocaleProvider initialLocale={locale}>
          <AppProviders>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </AppProviders>
        </LocaleProvider>
      </body>
    </html>
  );
}
