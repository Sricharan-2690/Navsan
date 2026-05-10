import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useQueueCandidates } from '@/features/queue/hooks/useQueueCandidates';
import { CandidateQueueRow } from '@/features/queue/components/CandidateQueueRow';
import { QueueBucket } from '@/features/queue/components/QueueBucket';
import { useKeyboardShortcuts } from '@/shared/keyboard/useKeyboardShortcuts';
import { LoadingBlock, ErrorBlock } from '@/shared/ui/StateBlock';
import { cn } from '@/shared/ui/cn';

type QueueFilter = 'all' | 'advance' | 'borderline' | 'reject';

const FILTER_STORAGE_KEY = 'tb.queueFilter';
const FILTER_VALUES: readonly QueueFilter[] = ['all', 'advance', 'borderline', 'reject'] as const;

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function firstName(name?: string | null): string {
  if (!name) return '';
  const trimmed = name.trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0];
}

function readStoredFilter(): QueueFilter {
  if (typeof window === 'undefined') return 'all';
  try {
    const raw = window.localStorage.getItem(FILTER_STORAGE_KEY);
    if (raw && (FILTER_VALUES as readonly string[]).includes(raw)) {
      return raw as QueueFilter;
    }
  } catch {
    return 'all';
  }
  return 'all';
}

export function TodayQueuePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { advance, borderline, reject, isLoading, isError } = useQueueCandidates();
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QueueFilter>(() => readStoredFilter());

  useEffect(() => {
    const param = searchParams.get('filter');
    if (param === 'aging' || param === 'borderline') {
      setFilter('borderline');
      const next = new URLSearchParams(searchParams);
      next.delete('filter');
      setSearchParams(next, { replace: true });
      return;
    }
    if ((FILTER_VALUES as readonly string[]).includes(param ?? '')) {
      setFilter(param as QueueFilter);
      const next = new URLSearchParams(searchParams);
      next.delete('filter');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FILTER_STORAGE_KEY, filter);
    } catch {
      /* ignore */
    }
  }, [filter]);

  const orderedIds = useMemo(() => {
    const source =
      filter === 'advance'
        ? advance
        : filter === 'borderline'
          ? borderline
          : filter === 'reject'
            ? reject
            : [...advance, ...borderline, ...reject];
    return source.map((c) => c.applicationId);
  }, [advance, borderline, reject, filter]);

  useEffect(() => {
    setFocusedId(orderedIds[0] ?? null);
  }, [filter, orderedIds]);

  const focusedCandidate = useMemo(
    () =>
      [...advance, ...borderline, ...reject].find((c) => c.applicationId === focusedId) ?? null,
    [advance, borderline, reject, focusedId],
  );

  useKeyboardShortcuts(
    {
      j: (e) => {
        if (orderedIds.length === 0) return;
        e.preventDefault();
        const idx = focusedId ? orderedIds.indexOf(focusedId) : -1;
        const next = orderedIds[Math.min(orderedIds.length - 1, idx + 1)] ?? orderedIds[0];
        setFocusedId(next);
      },
      ArrowDown: (e) => {
        if (orderedIds.length === 0) return;
        e.preventDefault();
        const idx = focusedId ? orderedIds.indexOf(focusedId) : -1;
        const next = orderedIds[Math.min(orderedIds.length - 1, idx + 1)] ?? orderedIds[0];
        setFocusedId(next);
      },
      k: (e) => {
        if (orderedIds.length === 0) return;
        e.preventDefault();
        const idx = focusedId ? orderedIds.indexOf(focusedId) : 0;
        const next = orderedIds[Math.max(0, idx - 1)] ?? orderedIds[0];
        setFocusedId(next);
      },
      ArrowUp: (e) => {
        if (orderedIds.length === 0) return;
        e.preventDefault();
        const idx = focusedId ? orderedIds.indexOf(focusedId) : 0;
        const next = orderedIds[Math.max(0, idx - 1)] ?? orderedIds[0];
        setFocusedId(next);
      },
      Enter: (e) => {
        if (!focusedCandidate) return;
        e.preventDefault();
        navigate(`/jobs/${focusedCandidate.jobId}/candidates/${focusedCandidate.applicationId}`);
      },
    },
    [orderedIds.join(','), focusedId, focusedCandidate, navigate],
  );

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock message="Could not load the queue." />;

  const total = advance.length + borderline.length;
  const allEmpty = total === 0 && reject.length === 0;
  const grandTotal = advance.length + borderline.length + reject.length;

  const headline = (() => {
    if (allEmpty) return "You're all caught up.";
    if (filter === 'advance') {
      return `${advance.length} ready to advance`;
    }
    if (filter === 'borderline') {
      return `${borderline.length} borderline — your call`;
    }
    if (filter === 'reject') {
      return `${reject.length} filtered out`;
    }
    if (total === 0) {
      return `${reject.length} candidates were filtered out.`;
    }
    return `${total} candidate${total === 1 ? '' : 's'} need${total === 1 ? 's' : ''} your attention`;
  })();

  const chips: Array<{ key: QueueFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: grandTotal },
    { key: 'advance', label: 'Ready', count: advance.length },
    { key: 'borderline', label: 'Borderline', count: borderline.length },
    { key: 'reject', label: 'Filtered', count: reject.length },
  ];

  const showAdvance = filter === 'all' || filter === 'advance';
  const showBorderline = filter === 'all' || filter === 'borderline';
  const showReject = filter === 'all' || filter === 'reject';

  return (
    <div className="max-w-5xl px-10 py-10">
      <header className="mb-10">
        <div className="mb-1.5 text-[13px] font-medium text-muted">
          {greeting()}
          {user?.name ? `, ${firstName(user.name)}` : ''}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink">
              {headline}
            </h1>
            {!allEmpty && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                <span className="font-medium text-ink">Across all your open roles</span>
                <span className="text-muted-2">·</span>
                <span>{advance.length} ready</span>
                <span className="text-muted-2">·</span>
                <span>{borderline.length} borderline</span>
                <span className="text-muted-2">·</span>
                <span>{reject.length} filtered out</span>
              </div>
            )}
          </div>
          {!allEmpty && (
            <div
              role="tablist"
              aria-label="Filter queue"
              className="flex flex-shrink-0 gap-1 rounded-md border border-line bg-surface-2 p-0.5"
            >
              {chips.map((chip) => {
                const active = filter === chip.key;
                return (
                  <button
                    key={chip.key}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setFilter(chip.key)}
                    className={cn(
                      'tb-focus inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12.5px] font-medium transition',
                      active
                        ? 'bg-surface text-ink shadow-sm'
                        : 'bg-transparent text-muted hover:text-ink',
                    )}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={cn(
                        'font-mono text-[10.5px]',
                        active ? 'text-muted' : 'text-muted-2',
                      )}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {allEmpty ? (
        <div className="rounded-md border border-line bg-surface p-12 text-center">
          <div className="text-base font-medium text-ink">Nothing to triage right now.</div>
          <div className="mt-1 text-sm text-muted">
            New candidates will land here as they finish Stage 1.
          </div>
        </div>
      ) : (
        <>
          {showAdvance && (
            <QueueBucket
              title="Ready to advance"
              tone="good"
              count={advance.length}
              subtitle="High-confidence yes. Each has a full report."
              defaultLimit={5}
            >
              {advance.map((c) => (
                <CandidateQueueRow
                  key={c.applicationId}
                  candidate={c}
                  focused={focusedId === c.applicationId}
                />
              ))}
              {advance.length === 0 && (
                <div className="rounded-md bg-surface-2 px-4 py-6 text-center text-[13px] text-muted">
                  No candidates ready to advance right now.
                </div>
              )}
            </QueueBucket>
          )}

          {showBorderline && (
            <QueueBucket
              title="Borderline — your call"
              tone="warn"
              count={borderline.length}
              subtitle="Strong on paper, but the AI flagged something specific."
              defaultLimit={5}
            >
              {borderline.map((c) => (
                <CandidateQueueRow
                  key={c.applicationId}
                  candidate={c}
                  focused={focusedId === c.applicationId}
                />
              ))}
              {borderline.length === 0 && (
                <div className="rounded-md bg-surface-2 px-4 py-6 text-center text-[13px] text-muted">
                  No borderline candidates.
                </div>
              )}
            </QueueBucket>
          )}

          {showReject && (
            <QueueBucket
              title="Filtered out"
              tone="neutral"
              count={reject.length}
              subtitle="Below the threshold. Click to review or override."
              collapsible={filter === 'all'}
              defaultOpen={filter !== 'all'}
              defaultLimit={5}
            >
              {reject.map((c) => (
                <CandidateQueueRow
                  key={c.applicationId}
                  candidate={c}
                  focused={focusedId === c.applicationId}
                />
              ))}
            </QueueBucket>
          )}
        </>
      )}
    </div>
  );
}
