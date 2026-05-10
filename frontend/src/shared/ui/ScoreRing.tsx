import { memo } from 'react';
import { cn } from '@/shared/ui/cn';

function ScoreRingImpl({
  value,
  size = 42,
  className,
}: {
  value?: number | null;
  size?: number;
  className?: string;
}) {
  const stroke = size <= 32 ? 3 : size <= 48 ? 4 : 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const labelSize = size <= 32 ? 11 : size <= 48 ? 13 : 16;

  const hasValue = typeof value === 'number' && Number.isFinite(value);
  const score = hasValue ? Math.max(0, Math.min(100, Math.round(value as number))) : 0;
  const offset = hasValue ? circumference - (score / 100) * circumference : circumference;
  const tone = !hasValue
    ? 'var(--tb-line)'
    : score >= 85
      ? 'var(--tb-good)'
      : score >= 70
        ? 'var(--tb-warn)'
        : 'var(--tb-muted-2)';

  return (
    <div
      className={cn('relative inline-flex flex-shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={hasValue ? `Score ${score}` : 'No score yet'}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--tb-line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span
        className="absolute font-semibold tracking-tight text-ink"
        style={{ fontSize: labelSize }}
      >
        {hasValue ? score : '—'}
      </span>
    </div>
  );
}

export const ScoreRing = memo(ScoreRingImpl);
