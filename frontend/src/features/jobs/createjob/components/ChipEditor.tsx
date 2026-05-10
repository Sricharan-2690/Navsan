import { useState } from 'react';
import { cn } from '@/shared/ui/cn';

export function ChipEditor({
  values,
  onChange,
  tone = 'good',
  placeholder = 'add…',
}: {
  values: string[];
  onChange: (v: string[]) => void;
  tone?: 'good' | 'neutral' | 'bad';
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');
  const toneClass =
    tone === 'good'
      ? 'border-good-100 bg-good-50 text-good-700'
      : tone === 'bad'
        ? 'border-bad-100 bg-bad-50 text-bad-700'
        : 'border-line bg-surface-2 text-ink';
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {values.map((v, i) => (
        <span
          key={`${v}-${i}`}
          className={cn(
            'inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium',
            toneClass,
          )}
        >
          {v}
          <button
            type="button"
            onClick={() => onChange(values.filter((_, idx) => idx !== i))}
            aria-label={`Remove ${v}`}
            className="text-muted-2 hover:text-ink"
          >
            ×
          </button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ',') && draft.trim()) {
            e.preventDefault();
            onChange([...values, draft.trim()]);
            setDraft('');
          }
        }}
        placeholder={placeholder}
        className="tb-focus h-6 min-w-[120px] rounded-sm border border-dashed border-accent-line bg-accent-soft px-2 text-xs text-ink outline-none transition placeholder:text-accent-hover hover:border-accent focus:border-accent focus:bg-surface"
      />
    </div>
  );
}
