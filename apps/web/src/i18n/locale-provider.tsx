'use client';

import { useRouter } from 'next/navigation';
import { createContext, ReactNode, useContext, useState } from 'react';
import { Locale, LOCALE_COOKIE } from './config';
import { dictionaries } from './dictionaries';
import { translateToVietnamese } from './errors';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, setState] = useState(initialLocale);
  const router = useRouter();

  function setLocale(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    setState(next);
    router.refresh(); // re-renders what the server owns, such as the page title
  }

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('useLocale must be used inside LocaleProvider');
  return value;
}

/** The texts of the current language: `const t = useT(); t.header.book`. */
export function useT() {
  return dictionaries[useLocale().locale];
}

/** Returns a function that puts an error message from the API or Zod into the current language. */
export function useTranslateError() {
  const { locale } = useLocale();
  return (message: string) => (locale === 'vi' ? translateToVietnamese(message) : message);
}
