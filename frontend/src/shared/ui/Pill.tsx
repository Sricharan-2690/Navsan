import type { ReactNode } from 'react';
import { cn } from '@/shared/ui/cn';

export type PillTone = 'good' | 'warn' | 'bad' | 'neutral' | 'accent';

const toneClass: Record<PillTone, string> = {
  good: 'border-good-100 bg-good-50 text-good-700',
  warn: 'border-warn-100 bg-warn-50 text-warn-700',
  bad: 'border-bad-100 bg-bad-50 text-bad-700',
  neutral: 'border-line bg-surface-2 text-ink',
  accent: 'border-accent-line bg-accent-soft text-accent-700',
};

export function Pill({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium',
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
