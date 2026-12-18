'use client';

import { Crumb, PAGE } from '@/features/public/parts';
import { useT } from '@/i18n/locale-provider';

export function PoliciesView() {
  const t = useT();
  const sections = t.site.policy.sections;

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className={`${PAGE} py-7`}>
          <Crumb name={t.header.policies} />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-semibold uppercase">{t.pages.policiesTitle}</h1>
            <p>{t.pages.policiesUpdated}</p>
          </div>
        </div>
      </header>
      <div className={`${PAGE} grid items-start gap-10 py-10 md:grid-cols-[220px_minmax(0,1fr)]`}>
        <aside className="md:sticky md:top-24">
          <nav className="border-l border-line">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="-ml-px block border-l-2 border-transparent px-4 py-2 text-sm font-semibold hover:border-gold"
              >
                {section.title}
              </a>
            ))}
          </nav>
          <div className="mt-5 border border-line bg-white p-4 text-sm">
            <h2 className="font-semibold">{t.pages.needHelp}</h2>
            <p>Hotline 1900 0000</p>
            <p>hello@playzone.example</p>
          </div>
        </aside>
        <div>
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 border-b border-line pb-8 pt-2 [&+section]:pt-8"
            >
              <p className="text-xs font-bold tracking-widest text-gold-dark">0{index + 1}</p>
              <h2 className="mt-1 text-2xl font-semibold uppercase">{section.title}</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
