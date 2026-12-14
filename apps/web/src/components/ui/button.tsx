import { ButtonHTMLAttributes, forwardRef } from 'react';

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'gold' | 'light';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'border-ink bg-ink text-white hover:bg-ink/85',
  outline: 'border-ink text-ink hover:bg-ink hover:text-white',
  ghost: 'border-transparent hover:bg-ink/5',
  gold: 'border-gold bg-gold text-ink hover:bg-gold/85',
  /** For dark backgrounds. */
  light: 'border-white/60 text-white hover:bg-white hover:text-ink',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 text-[11px]',
  md: 'min-h-11 px-5 text-xs',
};

/** The look of a button, for links that should look like one. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap border-[1.5px] font-bold uppercase tracking-widest transition disabled:cursor-not-allowed disabled:opacity-40 ${sizeStyles[size]} ${variantStyles[variant]}`;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`${buttonClass(variant, size)} ${className}`}
        {...props}
      />
    );
  },
);

Button.displayName = 'Button';
