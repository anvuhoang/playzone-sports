'use client';

import { LOCALES } from '@/i18n/config';
import { useLocale, useT } from '@/i18n/locale-provider';

export function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();
  const t = useT();

  return (
    <div
      role="group"
      aria-label={t.header.language}
      className="flex border border-white/40 text-xs font-bold"
    >
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
          className={`px-2.5 py-1.5 uppercase ${
            locale === option ? 'bg-white text-ink' : 'text-white'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
