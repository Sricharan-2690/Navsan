import type { ReactNode } from 'react';
import { cn } from '@/shared/ui/cn';

export function KbdHint({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded border border-line bg-surface-2 px-1 font-mono text-[11px] font-medium text-ink',
        className,
      )}
      aria-label={label}
    >
      {children}
    </kbd>
  );
}
