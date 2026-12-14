import { ReactNode } from 'react';

const TONES = {
  error: 'border-danger bg-danger/5 text-danger',
  success: 'border-success bg-success/10 text-success',
  info: 'border-gold bg-gold/10 text-ink',
};

export function Alert({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`border-l-4 px-4 py-3 text-sm ${TONES[tone]}`}
    >
      {children}
    </p>
  );
}
