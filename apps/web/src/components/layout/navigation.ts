/**
 * Every menu of the site. The pages behind these links already exist, so building a use case does
 * not require editing a menu.
 */
export const MEMBER_LINKS = [
  { href: '/bookings', label: 'bookings' },
  { href: '/membership', label: 'membership' },
  { href: '/tournaments', label: 'tournaments' },
  { href: '/profile', label: 'profile' },
] as const;

export const STAFF_LINKS = [
  { href: '/pos', label: 'today' },
  { href: '/pos/tournaments', label: 'matchDay' },
] as const;

export const ADMIN_LINKS = [
  { href: '/dashboard', label: 'reports' },
  { href: '/facilities', label: 'facilities' },
  { href: '/pricing', label: 'pricing' },
  { href: '/loyalty', label: 'loyalty' },
  { href: '/manage/tournaments', label: 'tournaments' },
  { href: '/staff', label: 'people' },
] as const;

/** Staff and admin screens have their own sidebar instead of the public header and footer. */
export function isOfficePath(pathname: string): boolean {
  return [...STAFF_LINKS, ...ADMIN_LINKS].some(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );
}
