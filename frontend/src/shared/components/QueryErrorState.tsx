import { AlertCircle } from 'lucide-react';
import { ApiRequestError, getErrorMessage } from '@/services/apiError';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

type QueryErrorStateProps = {
  title?: string;
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
};

/**
 * Inline error panel for query/mutation failures (with optional retry).
 */
export function QueryErrorState({
  title = 'Unable to load data',
  error,
  onRetry,
  retryLabel = 'Try again',
  className,
}: QueryErrorStateProps) {
  const message = getErrorMessage(error);
  const status =
    error instanceof ApiRequestError && error.status != null
      ? `HTTP ${error.status}`
      : null;
  const bodySnippet =
    error instanceof ApiRequestError && error.body != null
      ? typeof error.body === 'string'
        ? error.body
        : (() => {
            try {
              return JSON.stringify(error.body);
            } catch {
              return null;
            }
          })()
      : null;

  return (
    <div
      className={cn(
        'rounded-xl border border-[var(--color-danger)]/25 bg-[var(--color-danger-soft)] px-4 py-5 shadow-sm',
        className,
      )}
      role="alert"
    >
      <div className="flex gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-danger)]"
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[var(--color-danger)]">{title}</p>
          <p className="mt-1 text-sm text-[var(--color-danger)]/90">
            {status ? `${status}: ` : ''}
            {message}
          </p>
          {bodySnippet && bodySnippet !== message ? (
            <pre className="mt-2 max-h-40 overflow-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-left text-xs text-[var(--color-foreground)]">
              {bodySnippet}
            </pre>
          ) : null}
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              className="mt-4 border-[var(--color-danger)]/40 text-[var(--color-danger)] hover:bg-[var(--color-surface)] dark:hover:bg-[var(--color-muted-surface)]"
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
