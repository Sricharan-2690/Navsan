import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/shared/utils/cn';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'cta' | 'outline' | 'ghost';
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant = 'primary', type = 'button', ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center rounded-[var(--radius-md)] px-4 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
          variant === 'primary' &&
            'bg-[var(--color-primary)] text-[var(--color-primary-foreground)] shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:opacity-95',
          variant === 'cta' &&
            'bg-[var(--color-cta)] text-[var(--color-cta-foreground)] shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:opacity-95',
          variant === 'outline' &&
            'border border-[var(--color-border)] bg-white/55 text-[var(--color-foreground)] hover:bg-white/80 dark:bg-white/5 dark:hover:bg-white/10',
          variant === 'ghost' &&
            'bg-transparent text-[var(--color-foreground)] hover:bg-white/60 dark:hover:bg-white/10',
          className,
        )}
        {...props}
      />
    );
  },
);
