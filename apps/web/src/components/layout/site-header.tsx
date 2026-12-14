'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRole } from '@playzone/shared';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { Logo } from '@/components/layout/logo';
import { isOfficePath, MEMBER_LINKS } from '@/components/layout/navigation';
import { useSignOut } from '@/components/layout/use-sign-out';
import { Avatar } from '@/components/ui/avatar';
import { buttonClass } from '@/components/ui/button';
import { useT } from '@/i18n/locale-provider';
import { useSession } from '@/lib/session';

const PUBLIC_LINKS = [
  { href: '/book', label: 'book' },
  { href: '/membership', label: 'membership' },
  { href: '/tournaments', label: 'tournaments' },
] as const;

const MENU_ITEM = 'block px-4 py-2.5 text-left text-sm font-semibold hover:bg-stone';

export function SiteHeader() {
  const session = useSession();
  const pathname = usePathname();
  const signOut = useSignOut();
  const t = useT();

  if (isOfficePath(pathname)) return null;

  const role = session?.user.role;
  const accountLinks = [
    ...(role === UserRole.STAFF || role === UserRole.ADMIN
      ? [{ href: '/pos', text: t.header.pos }]
      : []),
    ...(role === UserRole.ADMIN ? [{ href: '/dashboard', text: t.header.admin }] : []),
    ...MEMBER_LINKS.map(({ href, label }) => ({ href, text: t.account[label] })),
  ];

  return (
    <header className="sticky top-0 z-30 bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-8">
        <Logo />

        <nav className="order-last flex w-full gap-6 text-xs font-bold uppercase tracking-widest md:order-none md:w-auto">
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className="py-1 hover:text-gold aria-[current=page]:text-gold"
            >
              {t.header[link.label]}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-h-10 items-center gap-3">
          <LanguageSwitcher />
          {session && (
            // The key closes the menu when the page changes.
            <details key={pathname} className="relative">
              <summary
                aria-label={session.user.fullName}
                className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden"
              >
                <Avatar name={session.user.fullName} />
                <span className="hidden lg:inline">{session.user.fullName}</span>
                <span aria-hidden="true" className="text-gold">
                  ▾
                </span>
              </summary>
              <div className="absolute right-0 mt-3 w-56 border border-line bg-white py-1 text-ink shadow-xl">
                {accountLinks.map((link) => (
                  <Link key={link.href} href={link.href} className={MENU_ITEM}>
                    {link.text}
                  </Link>
                ))}
                <button type="button" onClick={signOut} className={`w-full ${MENU_ITEM}`}>
                  {t.header.signOut}
                </button>
              </div>
            </details>
          )}
          {session === null && (
            <>
              <Link
                href="/login"
                className="text-xs font-bold uppercase tracking-widest hover:text-gold"
              >
                {t.header.login}
              </Link>
              <Link
                href="/register"
                className={`hidden sm:inline-flex ${buttonClass('light', 'sm')}`}
              >
                {t.header.register}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
