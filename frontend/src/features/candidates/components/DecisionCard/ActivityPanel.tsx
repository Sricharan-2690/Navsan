import type { ApplicationReport } from '@/shared/types/domain';

type Event = { label: string; at?: string | null };

function fmtDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

export function ActivityPanel({ report }: { report: ApplicationReport }) {
  const events: Event[] = [];
  events.push({ label: 'Applied', at: report.submittedAt });
  if (report.stage1Score !== null && report.stage1Score !== undefined) {
    events.push({ label: 'Resume screened', at: report.submittedAt });
  }
  if (report.aiReport?.createdAt) {
    events.push({ label: 'AI analysis ready', at: report.aiReport.createdAt });
  }
  if (report.updatedAt && report.updatedAt !== report.submittedAt) {
    events.push({ label: 'Last updated', at: report.updatedAt });
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-md border border-line bg-surface p-4">
      <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
        Activity
      </span>
      <ol className="flex flex-col gap-2">
        {events.map((e, i) => (
          <li key={i} className="flex items-baseline justify-between gap-3">
            <span className="text-[12.5px] text-ink">{e.label}</span>
            <span className="font-mono text-[11px] text-muted-2">{fmtDate(e.at) ?? '—'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
