import { useEffect, useRef, useState } from 'react';
import { Eye, Link2, MoreHorizontal, RotateCcw, XCircle } from 'lucide-react';
import { JdPreviewModal } from '@/features/jobs/components/JdPreviewModal';
import { CloseJobModal } from '@/features/jobs/components/CloseJobModal';
import { cn } from '@/shared/ui/cn';
import type { Job } from '@/shared/types/domain';

export type JobActionsPlacement = 'tile' | 'detail';

export function JobActionsMenu({
  job,
  placement = 'detail',
  onClosed,
}: {
  job: Job;
  placement?: JobActionsPlacement;
  onClosed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleToggle = (e: React.MouseEvent) => {
    stop(e);
    setOpen((v) => !v);
  };

  const handlePreview = (e: React.MouseEvent) => {
    stop(e);
    setOpen(false);
    setShowPreview(true);
  };

  const handleCopy = async (e: React.MouseEvent) => {
    stop(e);
    const url = `${window.location.origin}/apply/${job.id}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleClose = (e: React.MouseEvent) => {
    stop(e);
    setOpen(false);
    setShowClose(true);
  };

  const handleReopen = (e: React.MouseEvent) => {
    stop(e);
    setOpen(false);
  };

  const isClosed = job.status === 'closed';
  const triggerSize = placement === 'tile' ? 'h-7 w-7' : 'h-8 w-8';
  const menuPos = placement === 'tile' ? 'right-0 top-9' : 'right-0 top-9';

  return (
    <div ref={containerRef} className="relative" onClick={stop}>
      <button
        type="button"
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Role actions"
        className={cn(
          'tb-focus inline-flex items-center justify-center rounded-md text-muted transition hover:bg-surface-2 hover:text-ink',
          triggerSize,
          placement === 'detail' && 'border border-line bg-surface',
          open && 'bg-surface-2 text-ink',
        )}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-30 w-56 rounded-md border border-line bg-surface p-1.5 shadow-md',
            menuPos,
          )}
        >
          <button
            type="button"
            role="menuitem"
            onClick={handlePreview}
            className="tb-focus flex w-full items-center gap-2 rounded px-3 py-1.5 text-left text-[13px] text-ink hover:bg-surface-2"
          >
            <Eye className="h-3.5 w-3.5 text-muted" />
            Preview job description
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleCopy}
            className="tb-focus flex w-full items-center gap-2 rounded px-3 py-1.5 text-left text-[13px] text-ink hover:bg-surface-2"
          >
            <Link2 className="h-3.5 w-3.5 text-muted" />
            {copied ? 'Copied!' : 'Copy apply link'}
          </button>
          {isClosed ? (
            <button
              type="button"
              role="menuitem"
              onClick={handleReopen}
              disabled
              title="Reopen requires admin access"
              className="flex w-full cursor-not-allowed items-center gap-2 rounded px-3 py-1.5 text-left text-[13px] text-muted-2"
            >
              <RotateCcw className="h-3.5 w-3.5 text-muted-2" />
              Reopen job · admin only
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={handleClose}
              className="tb-focus flex w-full items-center gap-2 rounded px-3 py-1.5 text-left text-[13px] text-bad-700 hover:bg-bad-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              Close job
            </button>
          )}
        </div>
      )}

      {showPreview && <JdPreviewModal job={job} onClose={() => setShowPreview(false)} />}
      {showClose && (
        <CloseJobModal job={job} onClose={() => setShowClose(false)} onClosed={onClosed} />
      )}
    </div>
  );
}
