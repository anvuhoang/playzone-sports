'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { Logo } from '@/components/layout/logo';
import { ADMIN_LINKS, STAFF_LINKS } from '@/components/layout/navigation';
import { useSignOut } from '@/components/layout/use-sign-out';
import { useT } from '@/i18n/locale-provider';
import { useSession } from '@/lib/session';

/** Staff and admin screens: a dark sidebar, and nothing of the public site around them. */
export function OfficeShell({ area, children }: { area: 'staff' | 'admin'; children: ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const signOut = useSignOut();
  const t = useT();
  const links = area === 'staff' ? STAFF_LINKS : ADMIN_LINKS;

  return (
    <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-1">
      <aside className="flex flex-col gap-4 bg-ink py-5 text-white md:sticky md:top-0 md:h-screen">
        <div className="px-5">
          <Logo />
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-gold">
            {t.office[area]}
          </p>
        </div>
        <nav className="flex overflow-x-auto md:grid">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className="whitespace-nowrap border-b-4 border-transparent px-5 py-3 text-sm font-semibold hover:bg-white/5 aria-[current=page]:border-gold aria-[current=page]:bg-white/10 md:border-b-0 md:border-l-4"
            >
              {t.office[link.label]}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-4 px-5 text-sm md:mt-auto md:grid md:justify-items-start">
          <LanguageSwitcher />
          {area === 'admin' && (
            <Link href="/pos" className="hover:text-gold">
              {t.header.pos}
            </Link>
          )}
          <Link href="/" className="hover:text-gold">
            {t.office.website}
          </Link>
          <button type="button" onClick={signOut} className="hover:text-gold">
            {t.header.signOut}
          </button>
          {session && <p className="font-bold md:mt-2">{session.user.fullName}</p>}
        </div>
      </aside>
      <div className="min-w-0 px-4 py-8 sm:px-8">{children}</div>
    </div>
  );
}
