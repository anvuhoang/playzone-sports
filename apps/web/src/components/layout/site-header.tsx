'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { UserRole } from '@playzone/shared';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { Logo } from '@/components/layout/logo';
import { isOfficePath, MEMBER_LINKS } from '@/components/layout/navigation';
import { useSignOut } from '@/components/layout/use-sign-out';
import { Avatar } from '@/components/ui/avatar';
import { buttonClass } from '@/components/ui/button';
import { ScrollProgress } from '@/components/motion';
import { useT } from '@/i18n/locale-provider';
import { useSession } from '@/lib/session';

const MENU_ITEM = 'block px-4 py-2.5 text-left text-sm font-semibold hover:bg-stone';

export function SiteHeader() {
  const session = useSession();
  const pathname = usePathname();
  const signOut = useSignOut();
  const t = useT();
  const onHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 40);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  if (isOfficePath(pathname)) return null;

  const role = session?.user.role;
  const publicLinks = [
    { href: '/sports', text: t.header.sports },
    { href: '/book', text: t.header.book },
    { href: '/courts', text: t.pages.map },
    { href: '/club', text: t.header.membership },
    { href: '/events', text: t.header.tournaments },
    { href: '/policies', text: t.header.policies },
  ];
  const accountLinks = [
    ...(role === UserRole.STAFF || role === UserRole.ADMIN
      ? [{ href: '/pos', text: t.header.pos }]
      : []),
    ...(role === UserRole.ADMIN ? [{ href: '/dashboard', text: t.header.admin }] : []),
    ...MEMBER_LINKS.map(({ href, label }) => ({ href, text: t.account[label] })),
  ];

  return (
    // On the home page the header lies over the photo until the page is scrolled.
    <header
      className={`top-0 z-30 w-full text-white transition-all duration-500 ${
        onHome ? 'fixed' : 'sticky'
      } ${onHome && !scrolled ? 'bg-transparent lg:py-4' : 'bg-ink/95 backdrop-blur-md'}`}
    >
      <ScrollProgress />
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-8">
        <Logo />

        <nav className="order-last flex w-full gap-x-4 gap-y-1 overflow-x-auto text-[11px] font-bold uppercase tracking-wider lg:order-none lg:w-auto lg:flex-wrap lg:flex-1 lg:justify-center lg:gap-x-6 lg:text-xs lg:tracking-widest">
          {publicLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className="underline-grow whitespace-nowrap py-1 hover:text-gold aria-[current=page]:text-gold"
            >
              {link.text}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-h-10 items-center gap-3">
          <LanguageSwitcher />
          {session === null && (
            <Link
              href="/login"
              className="text-xs font-bold uppercase tracking-widest hover:text-gold"
            >
              {t.header.login}
            </Link>
          )}
          <Link href="/book" className={`wipe hidden sm:inline-flex ${buttonClass('light', 'sm')}`}>
            {t.header.bookNow}
          </Link>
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
        </div>
      </div>
    </header>
  );
}
