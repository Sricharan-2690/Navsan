import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import type { Job } from '@/shared/types/domain';

export function JdPreviewModal({ job, onClose }: { job: Job; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const meta = [job.department, job.location, job.workType, job.employmentType].filter(Boolean).join(' · ');

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 px-4 py-6"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${job.title}`}
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn(
          'flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-line bg-surface shadow-md',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-2">Job description</div>
            <h2 className="mt-1 truncate text-[18px] font-semibold tracking-tight text-ink">{job.title}</h2>
            {meta && <div className="mt-0.5 truncate text-[13px] text-muted">{meta}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tb-focus inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {job.description ? (
            <section>
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted-2">Description</h3>
              <div className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{job.description}</div>
            </section>
          ) : (
            <div className="rounded-md bg-surface-2 px-4 py-6 text-center text-[13px] text-muted">
              No description provided.
            </div>
          )}
          {job.requirements && (
            <section className="mt-6">
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted-2">Requirements</h3>
              <div className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{job.requirements}</div>
            </section>
          )}
          {job.coreSkills.length > 0 && (
            <section className="mt-6">
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted-2">Core skills</h3>
              <div className="flex flex-wrap gap-1.5">
                {job.coreSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center rounded-sm border border-line bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="flex justify-end border-t border-line bg-surface-2 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="tb-focus inline-flex h-9 items-center rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
