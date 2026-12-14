import type { Metadata } from 'next';
import { SiteHeader } from '@/components/layout/site-header';
import { dictionaries } from '@/i18n/dictionaries';
import { LocaleProvider } from '@/i18n/locale-provider';
import { getLocale } from '@/i18n/server';
import { AppProviders } from '@/providers/app-providers';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  return dictionaries[await getLocale()].meta;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <LocaleProvider initialLocale={locale}>
          <AppProviders>
            <SiteHeader />
            <main>{children}</main>
          </AppProviders>
        </LocaleProvider>
      </body>
    </html>
  );
}
