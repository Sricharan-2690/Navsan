import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export type FilterSelectOption = {
  value: string;
  label: string;
};

export type FilterSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: FilterSelectOption[];
  /** Shown when `value` is empty string */
  placeholder: string;
  icon: ReactNode;
  className?: string;
  /** Accessible name, e.g. "Location filter" */
  'aria-label': string;
};

export function FilterSelect({
  value,
  onChange,
  options,
  placeholder,
  icon,
  className,
  'aria-label': ariaLabel,
}: FilterSelectProps) {
  const id = useId();
  const listId = `${id}-listbox`;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder;

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      const el = rootRef.current;
      if (el && !el.contains(e.target as Node)) close();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <button
        type="button"
        id={`${id}-trigger`}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-[2.75rem] w-full min-w-0 items-center gap-0 rounded-xl border border-border/70 bg-white/70 px-3 text-left text-sm shadow-sm transition-colors dark:bg-white/5',
          'outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0',
          'hover:border-border hover:bg-white/80 dark:hover:bg-white/10',
          open && 'border-border bg-white/85 shadow-md dark:bg-white/10',
        )}
      >
        <span className="pointer-events-none flex shrink-0 items-center text-muted">
          {icon}
        </span>
        <span
          className={cn(
            'min-w-0 flex-1 truncate pl-2 pr-1 font-medium',
            value ? 'text-foreground' : 'text-muted',
          )}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted opacity-70 transition-transform duration-200',
            open && 'rotate-180',
          )}
          strokeWidth={2}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          id={listId}
          role="listbox"
          aria-labelledby={`${id}-trigger`}
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-full overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-xl"
        >
          <ul className="max-h-60 overflow-y-auto py-0.5">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value || '__all'} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={cn(
                      'flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors',
                      'outline-none ring-0 focus:bg-muted-surface focus:outline-none focus:ring-0',
                      isSelected
                        ? 'bg-[var(--color-primary)] text-white shadow-sm'
                        : 'text-foreground hover:bg-muted-surface',
                    )}
                    onClick={() => {
                      onChange(opt.value);
                      close();
                    }}
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {isSelected ? (
                        <Check
                          className="h-3.5 w-3.5 text-white"
                          strokeWidth={2.5}
                        />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {opt.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
