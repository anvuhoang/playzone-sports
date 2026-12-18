'use client';

import { useT } from '@/i18n/locale-provider';

export function PoliciesView() {
  const t = useT();
  const policy = t.site.policy;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-[1fr_2fr]">
      <div>
        <span className="text-[13px] font-bold uppercase tracking-[0.2em] text-gold-dark">
          {policy.kicker}
        </span>
        <h1 className="mt-4 text-4xl font-medium uppercase">{policy.title}</h1>
        <p className="mt-3 text-muted">{policy.intro}</p>
      </div>
      <div className="divide-y divide-line border-y border-line">
        {policy.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24 py-6">
            <h2 className="text-lg font-semibold uppercase">{section.title}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
