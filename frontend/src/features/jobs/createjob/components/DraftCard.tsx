import type { ReactNode } from 'react';

export function DraftCard({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-md border border-line bg-surface p-5 shadow-sm">
      <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink">{label}</div>
      <div className="mt-2">{children}</div>
      {hint && <div className="mt-2 text-[12px] leading-relaxed text-muted">{hint}</div>}
    </div>
  );
}
