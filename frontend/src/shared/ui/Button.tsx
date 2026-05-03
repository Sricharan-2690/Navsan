import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/ui/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: ReactNode;
};

const variantClass: Record<ButtonVariant, string> = {
  primary: 'border-accent bg-accent text-accent-ink hover:border-accent-hover hover:bg-accent-hover',
  secondary: 'border-line bg-surface text-ink hover:border-accent-line hover:bg-accent-soft',
  ghost: 'border-transparent bg-transparent text-muted hover:bg-accent-soft hover:text-ink',
  danger: 'border-red-200 bg-white text-bad hover:bg-red-50',
};

export function Button({ className, children, icon, variant = 'secondary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'tb-focus inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
        variantClass[variant],
        className,
      )}
      type={type}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
