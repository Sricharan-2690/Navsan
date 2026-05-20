import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { fetchApplicationStatus, type ApplicationStatusValue } from '@/features/candidate-portal/services/applyApi';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { Pill } from '@/shared/ui/Pill';
import { formatDate } from '@/shared/lib/format';
import { useTenant } from '@/features/tenant/TenantContext';
import type { Tenant } from '@/shared/types/domain';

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
        label: 'Stage 1 in review',
        stageLabel: 'Resume review',
      };
    case 'awaiting_audio':
      return {
        title: 'Next step sent by email',
        detail: 'Please use the interview link sent to your email if the hiring team invited you to continue.',
        tone: 'waiting',
        label: 'Stage 2 invitation sent',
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
        title: 'Thank you for applying',
        detail: 'Your submission is on file. The hiring team will contact you by email when there is an update.',
        tone: 'pending',
        label: 'Received',
        stageLabel: 'Application review',
      };
  }
}


// TODO: drop navsan fallbacks once tenant_branding.website_url/linkedin_url is backfilled.
export function tenantWebsiteUrl(tenant: Tenant | null): string | null {
  if (!tenant) return null;
  if (tenant.branding?.websiteUrl) return tenant.branding.websiteUrl;
  const subdomain = tenant.subdomain?.trim();
  if (subdomain === 'navsan') return 'https://navsan.com/';
  return null;
}

export function tenantLinkedinUrl(tenant: Tenant | null): string | null {
  if (!tenant) return null;
  if (tenant.branding?.linkedinUrl) return tenant.branding.linkedinUrl;
  const subdomain = tenant.subdomain?.trim();
  if (subdomain === 'navsan') return 'https://www.linkedin.com/company/navsan/posts/?feedView=all';
  return null;
}

export function ApplicationStatusPage() {
  const { id } = useParams<{ id: string }>();
  const { tenant } = useTenant();
  const applicationId = id?.trim() ?? '';

  const query = useQuery({
    queryKey: ['application-status', applicationId],
    queryFn: () => fetchApplicationStatus(applicationId),
    enabled: Boolean(applicationId),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status && TERMINAL_STATUSES.has(status) ? false : 20_000;
    },
  });
  const copy = statusCopy(query.data?.status);
  const tenantName = tenant?.name ?? 'Careers';
  const websiteHref = tenantWebsiteUrl(tenant);
  const linkedinHref = tenantLinkedinUrl(tenant);

  return (
    <div className="min-h-screen bg-background pb-16 text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-5 py-3 text-[13px]">
          <span className="font-semibold tracking-tight text-ink">{tenantName}</span>
          <span className="text-muted-2">·</span>
          <span className="text-muted">Application status</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[640px] px-5 pt-12 sm:pt-16">
        {!applicationId ? (
          <div className="rounded-md border border-warn-100 bg-warn-50 px-4 py-3 text-[13px] text-warn-700">
            Missing application id in the URL.
          </div>
        ) : null}

        {query.isLoading ? <LoadingBlock label="Checking your application" /> : null}
        {query.isError ? (
          <ErrorBlock message={query.error.message} onRetry={() => void query.refetch()} />
        ) : null}

        {applicationId && !query.isError ? (
          <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
            <div className="px-8 py-12 sm:px-14 sm:py-14">
              <div className="flex flex-col items-center text-center">
                <span className="grid h-[52px] w-[52px] place-items-center rounded-full bg-good-50 ring-4 ring-good-50/40">
                  <Check className="h-6 w-6 text-good-700" strokeWidth={2.5} />
                </span>
                <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
                  {copy.title}
                </h1>
                <p className="mt-3 max-w-md text-[14.5px] leading-6 text-muted">
                  Our recruiter team will review your profile and get back to you within 5 business days.
                </p>

                {query.data ? (
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    <Pill tone={copy.tone === 'success' ? 'good' : copy.tone === 'waiting' ? 'warn' : 'accent'}>
                      {copy.label}
                    </Pill>
                    <span className="text-[12px] text-muted">·</span>
                    <span className="text-[12px] text-muted">
                      Updated {formatDate(query.data.updatedAt)}
                    </span>
                  </div>
                ) : null}

                <div className="mt-6 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 py-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Reference</span>
                  <span className="font-mono text-[12px] text-ink">{applicationId.slice(0, 12)}</span>
                </div>
              </div>

              <div className="mt-10 rounded-md border border-line bg-surface-2 p-5 text-[13px] leading-relaxed text-muted">
                <strong className="text-ink">What happens next:</strong> {copy.detail} Hiring decisions and any next-step messages
                are communicated by email — this page never publishes outcomes.
              </div>
            </div>

            {websiteHref || linkedinHref ? (
              <footer className={`flex flex-col items-center gap-3 border-t border-line bg-surface-2/60 px-8 py-5 text-[13px] sm:flex-row sm:px-14 ${websiteHref && linkedinHref ? 'sm:justify-between' : 'sm:justify-center'}`}>
                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noreferrer"
                    className="tb-focus inline-flex items-center gap-1 font-semibold text-ink transition hover:text-accent-hover"
                  >
                    Visit {tenantName}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
                {linkedinHref && (
                  <a
                    href={linkedinHref}
                    target="_blank"
                    rel="noreferrer"
                    className="tb-focus inline-flex items-center gap-1 font-medium text-muted transition hover:text-ink"
                  >
                    Follow us on LinkedIn
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </footer>
            ) : null}
          </article>
        ) : null}

        <p className="mt-8 text-center text-[11.5px] text-muted">
          © 2026 {tenantName}. Hiring decisions stay human.
        </p>
      </main>
    </div>
  );
}
