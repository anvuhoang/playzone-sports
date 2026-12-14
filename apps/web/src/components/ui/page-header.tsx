import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  text?: string;
  /** Buttons shown on the right. */
  actions?: ReactNode;
}

export function PageHeader({ title, text, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold uppercase sm:text-3xl">{title}</h1>
        {text && <p className="mt-1 text-muted">{text}</p>}
      </div>
      {actions}
    </div>
  );
}
