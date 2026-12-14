'use client';

import { ReactNode, useEffect, useRef } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Built on <dialog>, which gives focus trapping and Escape-to-close for free. */
export function Modal({ open, title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-full max-w-md bg-stone p-6 text-ink backdrop:bg-ink/55"
    >
      <h2 className="text-lg font-semibold uppercase">{title}</h2>
      <div className="mt-4">{children}</div>
    </dialog>
  );
}
