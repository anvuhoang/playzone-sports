import { ReactNode } from 'react';

const TONES = {
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  danger: 'border-danger text-danger',
  muted: 'border-line text-muted',
  solid: 'border-ink bg-ink text-white',
};

/** A status label: booking, court, voucher or account state. */
export function Tag({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={`inline-block whitespace-nowrap border px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
