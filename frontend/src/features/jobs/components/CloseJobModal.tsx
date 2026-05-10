import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCloseJob } from '@/features/jobs/hooks/useJobs';
import { cn } from '@/shared/ui/cn';
import type { Job } from '@/shared/types/domain';

export function CloseJobModal({
  job,
  onClose,
  onClosed,
}: {
  job: Job;
  onClose: () => void;
  onClosed?: () => void;
}) {
  const mutation = useCloseJob(job.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mutation.isPending) {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, mutation.isPending]);

  const handleConfirm = () => {
    mutation.mutate(undefined, {
      onSuccess: () => {
        onClose();
        onClosed?.();
      },
    });
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 px-4 py-6"
      onClick={(e) => {
        e.stopPropagation();
        if (!mutation.isPending) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Close job"
        onClick={(e) => e.stopPropagation()}
        className={cn('w-full max-w-md rounded-md border border-line bg-surface shadow-md')}
      >
        <div className="px-5 pt-5">
          <h2 className="text-[16px] font-semibold tracking-tight text-ink">Close &lsquo;{job.title}&rsquo;?</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            Candidates already in the pipeline keep their state. The role disappears from the apply link.
          </p>
          {mutation.isError && (
            <div className="mt-3 rounded-md border border-bad-100 bg-bad-50 px-3 py-2 text-[12.5px] text-bad-700">
              {mutation.error.message || 'Could not close the role. Try again.'}
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="tb-focus inline-flex h-9 items-center rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={mutation.isPending}
            className="tb-focus inline-flex h-9 items-center rounded-md border border-accent bg-accent px-3 text-[13px] font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:opacity-60"
          >
            {mutation.isPending ? 'Closing…' : 'Close job'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
