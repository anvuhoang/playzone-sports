import { ReactNode } from 'react';

/** Photo and headline on the left, the form on the right. */
export function AuthShell({
  photo,
  headline,
  children,
}: {
  photo: string;
  headline: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-[calc(100svh-4rem)] lg:grid-cols-2">
      <div className="relative hidden items-end bg-ink p-12 text-white lg:flex">
        <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-ink/85 to-ink/10" />
        <p className="relative text-4xl font-semibold uppercase [font-stretch:112%]">{headline}</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-100">{children}</div>
      </div>
    </div>
  );
}
