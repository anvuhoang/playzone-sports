'use client';

import { useT } from '@/i18n/locale-provider';

/** Choose a time, pay the deposit, receive the code. */
export function BookingSteps({ current }: { current: 1 | 2 | 3 }) {
  const t = useT();

  return (
    <ol className="flex flex-wrap gap-5 text-sm font-semibold">
      {t.booking.steps.map((label, index) => {
        const step = index + 1;
        const circle =
          step < current
            ? 'border-gold bg-gold'
            : step === current
              ? 'border-ink bg-ink text-white'
              : 'border-ink/60';
        return (
          <li
            key={label}
            aria-current={step === current ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            <span className={`grid size-7 place-items-center border rounded-full ${circle}`}>
              {step < current ? '✓' : step}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
