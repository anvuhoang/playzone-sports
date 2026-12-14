import Link from 'next/link';

export function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 text-lg font-extrabold uppercase italic [font-stretch:125%]"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-8">
        <path d="M10 18H84L16 82H90" fill="none" stroke="currentColor" strokeWidth="12" />
        <circle cx="50" cy="50" r="19" className="fill-ink" />
        <circle cx="50" cy="50" r="13" className="fill-gold" />
      </svg>
      PlayZone
    </Link>
  );
}
