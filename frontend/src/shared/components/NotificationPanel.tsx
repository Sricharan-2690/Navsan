import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  CheckCircle2,
  Sparkles,
  Users,
  X,
  FileText,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export type NotificationItem = {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  icon: 'applicant' | 'ai' | 'job' | 'system';
};

const DEMO_NOTIFICATIONS: NotificationItem[] = [];

function NotificationIcon({ type }: { type: NotificationItem['icon'] }) {
  const common = 'h-4 w-4 shrink-0';
  switch (type) {
    case 'applicant':
      return <Users className={cn(common, 'text-[var(--color-primary)]')} strokeWidth={2} />;
    case 'ai':
      return <Sparkles className={cn(common, 'text-[var(--color-warning)]')} strokeWidth={2} />;
    case 'job':
      return <FileText className={cn(common, 'text-muted')} strokeWidth={2} />;
    default:
      return <Bell className={cn(common, 'text-muted')} strokeWidth={2} />;
  }
}

type NotificationPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onOpenChange(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('button[data-close]')?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex justify-end"
      aria-hidden={false}
    >
      <button
        type="button"
        className="absolute inset-0 bg-foreground/25 backdrop-blur-[3px]"
        aria-label="Close notifications"
        onClick={() => onOpenChange(false)}
      />

      <aside
        ref={panelRef}
        id="notification-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex h-full w-full max-w-[min(100vw,26rem)] flex-col border-l border-border bg-surface shadow-[-16px_0_48px_-8px_rgba(0,0,0,0.2)] dark:shadow-[-16px_0_56px_-8px_rgba(0,0,0,0.5)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-surface-elevated/40 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p
              id={titleId}
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Notifications
            </p>
            <p className="mt-0.5 text-sm text-muted">
              Hiring updates and AI pipeline events
            </p>
          </div>
          <button
            type="button"
            data-close
            onClick={() => onOpenChange(false)}
            className="rounded-xl p-2 text-muted transition-colors hover:bg-muted-surface hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
            aria-label="Close panel"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/80 px-5 py-3 sm:px-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Recent
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            Mark all read
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
          <ul className="space-y-2">
            {DEMO_NOTIFICATIONS.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={cn(
                    'flex w-full gap-3 rounded-xl border px-3 py-3 text-left transition-colors sm:px-4 sm:py-3.5',
                    n.unread
                      ? 'border-[var(--color-primary)]/20 bg-[var(--color-primary-soft)]/35 hover:bg-[var(--color-primary-soft)]/55'
                      : 'border-transparent bg-muted-surface/40 hover:bg-muted-surface/70',
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-surface shadow-sm',
                    )}
                  >
                    <NotificationIcon type={n.icon} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">{n.title}</p>
                      {n.unread ? (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted sm:text-[13px]">
                      {n.description}
                    </p>
                    <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-muted">
                      {n.time}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="shrink-0 border-t border-border bg-muted-surface/30 px-5 py-3 sm:px-6">
          <p className="text-center text-xs text-muted">
            Demo notifications — connect your API to stream live events.
          </p>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
