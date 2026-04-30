import { type HTMLAttributes } from 'react';
import { cn } from '@/shared/utils/cn';

export type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'glass-panel rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 shadow-sm',
        className,
      )}
      {...props}
    />
  );
}
