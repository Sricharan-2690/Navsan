import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/shared/ui/cn';

export type PaletteItem = {
  id: string;
  kind: string;
  label: string;
  sub?: string;
  onSelect: () => void;
};

export function CommandPalette({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: PaletteItem[];
}) {
  const [q, setQ] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = items.filter(
    (i) => !q || (i.label + ' ' + (i.sub ?? '')).toLowerCase().includes(q.toLowerCase()),
  );

  useEffect(() => {
    if (open) {
      setQ('');
      setActiveIdx(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [q]);

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[activeIdx];
      if (item) {
        item.onSelect();
        onClose();
      }
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 pt-[15vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-[480px] overflow-hidden rounded-md border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          autoFocus
          placeholder="Search candidates, jobs, actions…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onInputKeyDown}
          className="w-full border-b border-line bg-transparent px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-muted"
        />
        <div className="max-h-80 overflow-y-auto p-1.5" aria-live="polite">
          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-muted">No matches.</div>
          )}
          {filtered.map((it, i) => (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                it.onSelect();
                onClose();
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded px-3 py-2.5 text-left transition',
                i === activeIdx ? 'bg-surface-2' : 'bg-transparent',
              )}
            >
              <span className="w-16 font-mono text-[10px] uppercase tracking-wider text-muted-2">
                {it.kind}
              </span>
              <span className="text-sm font-medium text-ink">{it.label}</span>
              {it.sub && <span className="ml-2 flex-1 truncate text-xs text-muted">{it.sub}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
