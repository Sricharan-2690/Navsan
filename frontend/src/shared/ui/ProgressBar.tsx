import { cn } from '@/shared/utils/cn';

export type ProgressBarProps = {
  value: number;
  max?: number;
  /** Primary = orange brand; cta = lime / hills accent (e.g. communication). */
  variant?: 'primary' | 'cta';
  className?: string;
  trackClassName?: string;
  indicatorClassName?: string;
};

export function ProgressBar({
  value,
  max = 100,
  variant = 'primary',
  className,
  trackClassName,
  indicatorClassName,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'h-2 w-full overflow-hidden rounded-full',
          variant === 'cta'
            ? 'bg-[var(--color-cta-soft)]'
            : 'bg-[var(--color-progress-track-tinted)]',
          trackClassName,
        )}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all',
            variant === 'cta'
              ? 'bg-[var(--color-cta)]'
              : 'bg-[var(--color-primary)]',
            indicatorClassName,
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
