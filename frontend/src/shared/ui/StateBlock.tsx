import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';

export function LoadingBlock({ label = 'Loading workspace data' }: { label?: string }) {
  return (
    <div className="flex min-h-64 items-center justify-center gap-3 text-muted">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyBlock({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line bg-surface px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {detail ? <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{detail}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-bad">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-medium">Could not load this view</p>
        <p className="mt-1 text-red-700">{message}</p>
        {onRetry ? (
          <Button className="mt-3" variant="danger" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}
