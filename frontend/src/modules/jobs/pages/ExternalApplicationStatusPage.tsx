import { type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { useApplicationStatus } from '@/modules/jobs/hooks/useApplicationStatus';
import type { ApplicationStatusValue } from '@/modules/jobs/services/applicationStatusService';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { ThemePreferenceControl } from '@/shared/components/ThemePreferenceControl';

const STATUS_BANNER_SRC = '/apply-banner.svg';

type StatusCopy = {
  title: string;
  description: string;
  tone: 'pending' | 'success' | 'failure';
};

function copyForStatus(status: ApplicationStatusValue | undefined): StatusCopy {
  switch (status) {
    case 'awaiting_audio':
      return {
        title: 'Waiting on your interview recording',
        description:
          'We have received your application but have not yet processed your interview recording. If you just submitted it, this page will refresh automatically.',
        tone: 'pending',
      };
    case 'screening':
      return {
        title: 'Reviewing your resume',
        description:
          'Our AI screening is evaluating your resume against the role. This usually takes a minute or two.',
        tone: 'pending',
      };
    case 'processing':
      return {
        title: 'Processing your interview',
        description:
          'We are transcribing your audio and running the analysis. You can safely close this window — we will email you when there is an update.',
        tone: 'pending',
      };
    case 'review_ready':
      return {
        title: 'Your interview is complete',
        description:
          'Thanks for taking the time to record your responses. The hiring team will review them shortly.',
        tone: 'success',
      };
    case 'rejected':
      return {
        title: 'Application closed',
        description:
          'Thank you for your interest. After review, we will not be moving forward with your application for this role.',
        tone: 'failure',
      };
    case 'screening_failed':
      return {
        title: 'We could not screen your resume',
        description:
          'Something went wrong while screening your resume automatically. Our team has been notified and may reach out by email.',
        tone: 'failure',
      };
    case 'hired':
      return {
        title: 'Welcome aboard',
        description: 'Your application is marked as hired. Check your email for next steps.',
        tone: 'success',
      };
    default:
      return {
        title: 'Application received',
        description:
          'We have your submission on file. This page will keep you up to date as our team reviews it.',
        tone: 'pending',
      };
  }
}

type StatusHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  meta?: ReactNode;
};

function StatusHero({ eyebrow, title, description, meta }: StatusHeroProps) {
  return (
    <header className="relative isolate overflow-hidden border-b border-white/10 bg-slate-950">
      <img
        src={STATUS_BANNER_SRC}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.92]"
        decoding="async"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/93 to-slate-900/50"
        aria-hidden
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35"
        aria-hidden
      />
      <ThemePreferenceControl
        className="absolute right-4 top-4 z-20 sm:right-8 sm:top-6"
        buttonClassName="text-white/85 hover:bg-white/10 hover:text-white focus-visible:ring-offset-slate-950"
      />
      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300/95 sm:text-xs">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-sans text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200/95 sm:text-base">
          {description}
        </p>
        {meta ? <div className="mt-4">{meta}</div> : null}
      </div>
    </header>
  );
}

function ToneIcon({ tone }: { tone: StatusCopy['tone'] }) {
  if (tone === 'success') {
    return <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />;
  }
  if (tone === 'failure') {
    return <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />;
  }
  return (
    <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" aria-hidden />
  );
}

export function ExternalApplicationStatusPage() {
  const { id } = useParams<{ id: string }>();
  useDocumentTitle('Application status · Talent Bridge');

  const applicationId = id?.trim() ?? '';
  const query = useApplicationStatus(applicationId || undefined);

  const status = query.data?.status;
  const copy = copyForStatus(status);

  const idLabel = applicationId.slice(0, 36);

  return (
    <div className="min-h-screen bg-[var(--color-background)]">
      <StatusHero
        eyebrow="Talent Bridge · Status"
        title={copy.title}
        description={copy.description}
        meta={
          applicationId ? (
            <p className="text-xs text-slate-300/95 sm:text-sm">
              <span className="font-medium text-slate-100">Application</span>{' '}
              <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white sm:text-xs">
                {idLabel}
              </span>
            </p>
          ) : null
        }
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-14 sm:px-6 sm:pb-16 -mt-12 sm:-mt-16">
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.2)] ring-1 ring-black/[0.04] dark:shadow-[0_22px_55px_-14px_rgba(0,0,0,0.55)] dark:ring-white/[0.06]">
          <div className="border-b border-border bg-gradient-to-br from-muted-surface/80 to-muted-surface/40 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-2 text-foreground">
              <ToneIcon tone={copy.tone} />
              <span className="text-sm font-semibold">Current status</span>
            </div>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              We refresh this page every 20 seconds while your application is being processed.
            </p>
          </div>

          <div className="space-y-4 p-5 sm:p-8">
            {!applicationId ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
                Missing application id in the URL.
              </p>
            ) : null}

            {query.isError ? (
              <QueryErrorState
                title="Unable to load application status"
                error={query.error}
                onRetry={() => void query.refetch()}
              />
            ) : null}

            {query.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Checking your application status…
              </div>
            ) : null}

            {query.data ? (
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-muted-surface/30 p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Status
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-foreground">
                    {query.data.status || 'unknown'}
                  </dd>
                </div>
                {typeof query.data.stage === 'number' ? (
                  <div className="rounded-lg border border-border bg-muted-surface/30 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Stage
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-foreground">
                      Stage {query.data.stage}
                    </dd>
                  </div>
                ) : null}
                {typeof query.data.stage1Score === 'number' ? (
                  <div className="rounded-lg border border-border bg-muted-surface/30 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Stage 1 score
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-foreground">
                      {query.data.stage1Score}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
