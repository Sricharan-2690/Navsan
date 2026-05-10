import type { ReactNode } from 'react';
import { cn } from '@/shared/ui/cn';

export type BannerTone = 'good' | 'warn' | 'bad' | 'neutral';

const toneClass: Record<BannerTone, string> = {
  good: 'border-good-100 bg-good-50',
  warn: 'border-warn-100 bg-warn-50',
  bad: 'border-bad-100 bg-bad-50',
  neutral: 'border-line bg-surface-2',
};

const toneRole: Record<BannerTone, 'status' | 'alert'> = {
  good: 'status',
  warn: 'status',
  bad: 'alert',
  neutral: 'status',
};

export function ToneBanner({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BannerTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={toneRole[tone]}
      className={cn('rounded-md border px-5 py-4 text-ink', toneClass[tone], className)}
    >
      {children}
    </div>
  );
}
