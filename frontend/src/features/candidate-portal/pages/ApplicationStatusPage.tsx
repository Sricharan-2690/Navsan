import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { CandidateHero } from '@/features/candidate-portal/components/CandidateHero';
import { fetchApplicationStatus, type ApplicationStatusValue } from '@/features/candidate-portal/services/applyApi';
import { ErrorBlock } from '@/shared/ui/StateBlock';
import { formatDate } from '@/shared/lib/format';
import { useTenant } from '@/features/tenant/TenantContext';

type CandidateSafeStatus = {
  title: string;
  detail: string;
  tone: 'pending' | 'success' | 'waiting';
  label: string;
  stageLabel: string;
};

const TERMINAL_STATUSES = new Set<ApplicationStatusValue>([
  'review_ready',
  'shortlisted',
  'technical_interview',
  'hr_round',
  'offer',
  'next_stage',
  'selected',
  'hired',
  'rejected',
  'screening_failed',
  'processing_failed',
]);

function statusCopy(status?: ApplicationStatusValue): CandidateSafeStatus {
  switch (status) {
    case 'submitted':
    case 'screening':
      return {
        title: 'Application received',
        detail: 'Your application is with the hiring team. They will contact you by email when there is an update.',
        tone: 'pending',
        label: 'Under review',
        stageLabel: 'Resume review',
      };
    case 'awaiting_audio':
      return {
        title: 'Next step sent by email',
        detail: 'Please use the interview link sent to your email if the hiring team invited you to continue.',
        tone: 'waiting',
        label: 'Action requested',
        stageLabel: 'Interview invitation',
      };
    case 'processing':
      return {
        title: 'Interview submitted',
        detail: 'Your interview response has been received. The hiring team will review it and contact you by email.',
        tone: 'pending',
        label: 'Under review',
        stageLabel: 'Interview review',
      };
    case 'review_ready':
      return {
        title: 'Interview review received',
        detail: 'Your response is now ready for the hiring team to review. They will contact you by email when there is an update.',
        tone: 'success',
        label: 'Recruiter review',
        stageLabel: 'Hiring team review',
      };
    case 'shortlisted':
    case 'technical_interview':
    case 'hr_round':
    case 'offer':
    case 'next_stage':
    case 'selected':
    case 'hired':
      return {
        title: 'Hiring team update pending',
        detail: 'The hiring team has an update for your application. Any next step or outcome will be shared by email.',
        tone: 'success',
        label: 'Update pending',
        stageLabel: 'Hiring team follow-up',
      };
    case 'rejected':
    case 'screening_failed':
    case 'processing_failed':
      return {
        title: 'Application review complete',
        detail: 'The hiring team will share the official outcome by email. This page does not publish hiring decisions.',
        tone: 'success',
        label: 'Communication pending',
        stageLabel: 'Hiring team follow-up',
      };
    default:
      return {
        title: 'Application received',
        detail: 'Your submission is on file. The hiring team will contact you by email when there is an update.',
        tone: 'pending',
        label: 'Received',
        stageLabel: 'Application review',
      };
  }
}

export function ApplicationStatusPage() {
  const { id } = useParams<{ id: string }>();
  const { tenant } = useTenant();
  const applicationId = id?.trim() ?? '';
  const query = useQuery({
    queryKey: ['application-status', applicationId],
    queryFn: () => fetchApplicationStatus(applicationId),
    enabled: Boolean(applicationId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && TERMINAL_STATUSES.has(status) ? false : 20_000;
    },
  });
  const copy = statusCopy(query.data?.status);

  return (
    <main className="min-h-screen bg-background">
      <CandidateHero
        description={copy.detail}
        eyebrow={`${tenant?.name ?? 'Careers'} status`}
        title={copy.title}
        meta={applicationId ? (
          <span className="rounded-md border border-white/15 bg-white/10 px-2 py-1 font-mono text-xs text-white">
            {applicationId.slice(0, 36)}
          </span>
        ) : null}
      />
      <section className="relative z-10 mx-auto -mt-12 max-w-4xl px-4 pb-14 sm:px-6">
        <div className="overflow-hidden rounded-md border border-line bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)]">
          <div className="border-b border-line bg-raised px-5 py-4 sm:px-8">
            <div className="flex items-center gap-2 text-ink">
              {copy.tone === 'success' ? <CheckCircle2 className="h-5 w-5 text-good" /> : copy.tone === 'pending' ? <Loader2 className="h-5 w-5 animate-spin text-accent" /> : <Clock className="h-5 w-5 text-warn" />}
              <span className="text-sm font-semibold">Current status</span>
            </div>
            <p className="mt-1 text-xs text-muted">Hiring decisions and outcome messages are communicated by email.</p>
          </div>
          <div className="space-y-4 p-5 sm:p-8">
            {!applicationId ? (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warn">Missing application id in the URL.</p>
            ) : null}
            {query.isError ? <ErrorBlock message={query.error.message} onRetry={() => void query.refetch()} /> : null}
            {query.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking application status
              </div>
            ) : null}
            {query.data ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-md border border-line bg-raised p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Status</dt>
                  <dd className="mt-2 inline-flex rounded-sm border border-accent-line bg-accent-soft px-2 py-1 text-xs font-medium text-accent-hover">
                    {copy.label}
                  </dd>
                </div>
                <div className="rounded-md border border-line bg-raised p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Current step</dt>
                  <dd className="mt-2 font-medium text-ink">{copy.stageLabel}</dd>
                </div>
                <div className="rounded-md border border-line bg-raised p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Last updated</dt>
                  <dd className="mt-2 font-medium text-ink">{formatDate(query.data.updatedAt)}</dd>
                </div>
                <div className="rounded-md border border-line bg-raised p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Next communication</dt>
                  <dd className="mt-2 font-medium text-ink">Email from the hiring team</dd>
                </div>
              </dl>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
