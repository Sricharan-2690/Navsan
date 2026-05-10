import { cn } from '@/shared/ui/cn';

export type AvatarTone = 'good' | 'warn' | 'neutral' | 'accent';
export type AvatarSize = 32 | 40 | 56;

const toneClass: Record<AvatarTone, string> = {
  good: 'bg-good-50 text-good-700',
  warn: 'bg-warn-50 text-warn-700',
  neutral: 'bg-surface-2 text-ink',
  accent: 'bg-accent-soft text-accent-700',
};

const sizeClass: Record<AvatarSize, string> = {
  32: 'h-8 w-8 text-xs',
  40: 'h-10 w-10 text-sm',
  56: 'h-14 w-14 text-base',
};

function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(parts[0])[0] ?? '';
  const last = Array.from(parts[parts.length - 1])[0] ?? '';
  return (first + last).toUpperCase();
}

export function Avatar({
  name,
  tone = 'neutral',
  size = 40,
  className,
  decorative = false,
}: {
  name?: string | null;
  tone?: AvatarTone;
  size?: AvatarSize;
  className?: string;
  decorative?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex flex-shrink-0 items-center justify-center rounded-full font-semibold tracking-tight',
        sizeClass[size],
        toneClass[tone],
        className,
      )}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : (name ?? 'User')}
    >
      {initials(name)}
    </span>
  );
}
