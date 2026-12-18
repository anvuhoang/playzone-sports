'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { useT } from '@/i18n/locale-provider';

export const PAGE = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

export function Crumb({ name }: { name: string }) {
  const t = useT();
  return (
    <nav aria-label="breadcrumb" className="mb-3 text-xs font-bold uppercase tracking-widest">
      <Link href="/">{t.pages.home}</Link>
      <span className="text-gold"> / {name}</span>
    </nav>
  );
}

/** A full-width strip with a small label and a heading. */
export function Band({
  eyebrow,
  title,
  white,
  children,
}: {
  eyebrow?: string;
  title?: string;
  white?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={white ? 'bg-white py-12' : 'py-12'}>
      <div className={PAGE}>
        {title && (
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-dark">{eyebrow}</p>
            <h2 className="mt-1 text-2xl font-semibold uppercase">{title}</h2>
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

export function TextCards({ items, numbered }: { items: string[][]; numbered?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([heading, text], index) => (
        <div key={heading} className="border border-line bg-white p-5">
          {numbered && <p className="text-xs font-bold text-gold-dark">0{index + 1}</p>}
          <h3 className="font-semibold">{heading}</h3>
          <p className="mt-1 text-sm">{text}</p>
        </div>
      ))}
    </div>
  );
}
