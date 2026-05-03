import { cn } from '@/shared/ui/cn';
import { titleize } from '@/shared/lib/format';

const positive = new Set(['active', 'review_ready', 'shortlisted', 'technical_interview', 'hr_round', 'offer', 'next_stage', 'selected']);
const negative = new Set(['rejected', 'screening_failed', 'processing_failed', 'provisioning_failed', 'suspended']);
const active = new Set(['submitted', 'screening', 'awaiting_audio', 'processing']);

export function StatusChip({ value }: { value?: string | null }) {
  const status = value || 'unknown';
  const className = positive.has(status)
    ? 'border-emerald-200 bg-emerald-50 text-good'
    : negative.has(status)
      ? 'border-red-200 bg-red-50 text-bad'
      : active.has(status)
        ? 'border-amber-200 bg-amber-50 text-warn'
        : 'border-line bg-raised text-muted';
  return (
    <span className={cn('inline-flex items-center rounded-sm border px-2 py-1 text-xs font-medium', className)}>
      {titleize(status)}
    </span>
  );
}
