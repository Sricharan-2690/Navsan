import { Children, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/shared/ui/cn';

type Tone = 'good' | 'warn' | 'neutral';

const toneBg: Record<Tone, string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  neutral: 'bg-muted-2',
};

export function QueueBucket({
  title,
  subtitle,
  count,
  tone,
  collapsible = false,
  defaultOpen = true,
  defaultLimit,
  children,
}: {
  title: string;
  subtitle?: string;
  count: number;
  tone: Tone;
  collapsible?: boolean;
  defaultOpen?: boolean;
  defaultLimit?: number;
  children: ReactNode;
}) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const [expanded, setExpanded] = useState(false);
  const headerInteractive = collapsible;
  const open = collapsible ? localOpen : true;

  const items = Children.toArray(children);
  const limit = typeof defaultLimit === 'number' && defaultLimit > 0 ? defaultLimit : 0;
  const overflow = limit > 0 && items.length > limit;
  const visibleItems = overflow && !expanded ? items.slice(0, limit) : items;

  return (
    <section className="mb-8">
      <button
        type="button"
        onClick={() => headerInteractive && setLocalOpen((v) => !v)}
        className={cn(
          'flex w-full items-center gap-5 pb-3.5 text-left',
          headerInteractive ? 'cursor-pointer' : 'cursor-default',
        )}
        aria-expanded={headerInteractive ? open : undefined}
      >
        <span className={cn('h-2 w-2 flex-shrink-0 rounded-full', toneBg[tone])} aria-hidden />
        <h2 className="text-sm font-semibold tracking-tight text-ink">{title}</h2>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium text-ink">
          {count}
        </span>
        {subtitle && <span className="flex-1 text-[13px] text-muted">{subtitle}</span>}
        {headerInteractive && (
          <ChevronRight
            className={cn('h-4 w-4 flex-shrink-0 text-muted transition-transform', open && 'rotate-90')}
          />
        )}
      </button>
      {open && (
        <div className="flex flex-col gap-2">
          {visibleItems}
          {overflow && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="tb-focus mt-2 self-start text-[12px] font-medium text-accent-hover hover:text-accent-700"
            >
              {expanded ? 'Show less' : `Show all ${items.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
