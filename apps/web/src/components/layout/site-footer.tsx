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

  const f = t.site.footer;
  const columns = [
    {
      title: f.play,
      links: [
        { href: '/sports', text: f.allSports },
        { href: '/book', text: t.header.book },
        { href: '/courts', text: t.pages.map },
        { href: '/club', text: t.header.membership },
        { href: '/#how', text: f.how },
      ],
    },
    {
      title: f.policies,
      links: t.site.policy.sections
        .filter((section) => section.id !== 'checkin')
        .map((section) => ({ href: `/policies#${section.id}`, text: section.title })),
    },
    {
      title: f.company,
      links: [
        { href: '/', text: f.aboutUs },
        { href: '/events', text: t.header.tournaments },
      ],
    },
  ];

  return (
    <footer className="bg-ink pb-10 pt-24 text-[13px] text-white/65">
      <div className="mx-auto w-full max-w-[1320px] px-[clamp(22px,5vw,64px)]">
        <div className="grid grid-cols-2 gap-12 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 space-y-4 md:col-span-1">
            <div className="text-white">
              <Logo />
            </div>
            <p className="max-w-[34ch]">{f.about}</p>
            <p>
              {f.address}
              <br />
              Hotline 1900 0000
              <br />
              hello@playzone.example
              <br />
              {f.hours}
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="mb-5 text-[11px] uppercase tracking-[0.34em] text-gold">
                {column.title}
              </h4>
              <ul className="grid gap-2.5">
                {column.links.map((link) => (
                  <li key={link.text}>
                    <Link href={link.href} className="hover:text-white">
                      {link.text}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <ul className="mt-18 flex flex-wrap gap-x-8 gap-y-2 border-y border-white/10 py-8 text-[11px] uppercase tracking-[0.2em]">
          {f.tags.map((tag) => (
            <li key={tag}>
              <Link href="/book" className="hover:text-gold">
                {tag}
              </Link>
            </li>
          ))}
        </ul>
        <p
          aria-hidden="true"
          className="whitespace-nowrap pb-6 pt-12 text-center text-[clamp(40px,10.4vw,160px)] font-thin uppercase leading-none tracking-[0.14em] text-white/10"
        >
          PlayZone
        </p>
        <div className="flex flex-wrap justify-between gap-3 text-[11px] tracking-[0.14em]">
          <span>{f.illustrative}</span>
          <span>{f.credit}</span>
        </div>
      </div>
    </footer>
  );
}
