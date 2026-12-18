'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode } from 'react';
import { UserRole } from '@playzone/shared';
import { MEMBER_LINKS } from '@/components/layout/navigation';
import { useSignOut } from '@/components/layout/use-sign-out';
import { Avatar } from '@/components/ui/avatar';
import { loyaltyApi } from '@/features/loyalty/api/loyalty.api';
import { useT } from '@/i18n/locale-provider';
import { useSession } from '@/lib/session';

const ITEM =
  'border border-line px-3 py-1.5 text-left text-sm font-semibold md:border-0 md:border-l-4 md:border-transparent md:px-5 md:py-2.5';

/** The member area: who is signed in and where they can go on the left, the screen on the right. */
export function AccountShell({ children }: { children: ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const signOut = useSignOut();
  const t = useT();
  const membership = useQuery({
    queryKey: ['loyalty', 'overview'],
    queryFn: loyaltyApi.getOverview,
    enabled: session?.user.role === UserRole.MEMBER,
  });
  const tier = membership.data?.currentTier?.name;

  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] items-start gap-6 px-4 py-8 sm:px-8 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8">
      <aside className="border border-line bg-white md:sticky md:top-20">
        {session && (
          <div className="flex items-center gap-3 p-5">
            <Avatar name={session.user.fullName} />
            <p className="font-bold leading-tight">{session.user.fullName}</p>
          </div>
        )}
        {membership.data && tier && (
          <div className="hidden bg-ink px-5 py-3.5 text-white md:block">
            <p className="text-xs text-white/70">{t.booking.tier}</p>
            <p className="text-[22px] font-bold uppercase text-gold">
              {(t.booking.tiers as Record<string, string>)[tier] ?? tier}
            </p>
            <p className="text-xs text-white/70">
              {membership.data.loyaltyPoints} {t.booking.points}
            </p>
          </div>
        )}
        <nav className="flex flex-wrap gap-2 px-3 pb-3 md:grid md:gap-0 md:px-0 md:pb-2">
          {MEMBER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className={`${ITEM} hover:bg-stone aria-[current=page]:bg-ink aria-[current=page]:text-white md:aria-[current=page]:border-gold md:aria-[current=page]:bg-stone md:aria-[current=page]:text-ink`}
            >
              {t.account[link.label]}
            </Link>
          ))}
          <button type="button" onClick={signOut} className={`${ITEM} hover:bg-stone`}>
            {t.header.signOut}
          </button>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
