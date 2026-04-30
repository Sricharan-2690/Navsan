import { type HTMLAttributes } from 'react';
import { cn } from '@/shared/utils/cn';

export type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'muted';

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
  dot?: boolean;
};

const variantClass: Record<BadgeVariant, string> = {
  default:
    'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-transparent',
  success:
    'bg-[var(--color-success-soft)] text-[var(--color-success)] border border-transparent',
  danger:
    'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-transparent',
  warning:
    'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-transparent',
  muted:
    'bg-[var(--color-muted-surface)] text-[var(--color-muted)] border border-[var(--color-border)]',
};

export function Badge({
  className,
  variant = 'default',
  dot,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide',
        variantClass[variant],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            variant === 'success' && 'bg-[var(--color-success)]',
            variant === 'muted' && 'bg-[var(--color-muted)]',
            variant === 'default' && 'bg-[var(--color-primary)]',
            variant === 'danger' && 'bg-[var(--color-danger)]',
            variant === 'warning' && 'bg-[var(--color-warning)]',
          )}
        />
      )}
      {children}
    </span>
  );
}
