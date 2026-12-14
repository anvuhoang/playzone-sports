'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/layout/logo';
import { isOfficePath } from '@/components/layout/navigation';
import { useT } from '@/i18n/locale-provider';

export function SiteFooter() {
  const pathname = usePathname();
  const t = useT();

  if (isOfficePath(pathname)) return null;

  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-8 px-4 py-12 sm:px-8">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-sm text-white/70">{t.footer.about}</p>
          <p className="text-sm text-white/70">{t.footer.hours}</p>
        </div>
        <nav className="grid gap-2 text-sm">
          <Link href="/book" className="hover:text-gold">
            {t.header.book}
          </Link>
          <Link href="/membership" className="hover:text-gold">
            {t.header.membership}
          </Link>
          <Link href="/tournaments" className="hover:text-gold">
            {t.header.tournaments}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
