import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import type { JobApplicant } from '@/modules/candidates/types';
import { JobApplicantsRoleView } from '@/modules/jobs/components/JobApplicantsRoleView';
import { useJobQuery } from '@/modules/jobs/hooks/useJobQuery';
import { useJobApplicantsQuery } from '@/modules/jobs/hooks/useJobApplicantsQuery';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { Button } from '@/shared/ui/Button';
import { asArray } from '@/shared/utils/asArray';

export function JobApplicantsPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const jobQuery = useJobQuery(jobId);
  const applicantsQuery = useJobApplicantsQuery(jobId);

  useDocumentTitle(
    jobQuery.data
      ? `${jobQuery.data.title} · Candidates · NAVSAN`
      : 'Candidates · NAVSAN',
  );

  const list = useMemo(
    () => asArray<JobApplicant>(applicantsQuery.data),
    [applicantsQuery.data],
  );

  if (!jobId) {
    return <Navigate to="/jobs" replace />;
  }

  const actions = (
    <Link to="/jobs/create">
      <Button variant="outline" type="button" className="gap-2">
        <span className="text-lg leading-none">+</span>
        New Job Post
      </Button>
    </Link>
  );

  if (jobQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 sm:px-8 lg:px-12 xl:px-16">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
          All jobs
        </Link>
        <h1 className="text-heading-page text-foreground">Role candidates</h1>
        <QueryErrorState
          title="Unable to load job"
          error={jobQuery.error}
          onRetry={() => void jobQuery.refetch()}
        />
      </div>
    );
  }

  if (applicantsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 sm:px-8 lg:px-12 xl:px-16">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
          All jobs
        </Link>
        <h1 className="text-heading-page text-foreground">
          {jobQuery.data?.title ?? 'Role'} · Candidates
        </h1>
        <QueryErrorState
          title="Unable to load applicants"
          error={applicantsQuery.error}
          onRetry={() => void applicantsQuery.refetch()}
        />
      </div>
    );
  }

  if (!jobQuery.data && jobQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 py-12 sm:px-8 lg:px-12 xl:px-16">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
          All jobs
        </Link>
        <p className="text-body-sm text-muted">Loading role…</p>
      </div>
    );
  }

  if (!jobQuery.data) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 py-12 sm:px-8 lg:px-12 xl:px-16">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
          All jobs
        </Link>
        <p className="text-body-sm text-muted">Unable to show this role.</p>
      </div>
    );
  }

  return (
    <JobApplicantsRoleView
      job={jobQuery.data}
      actions={actions}
      isLoading={jobQuery.isLoading || applicantsQuery.isLoading}
      applicants={list}
      resolveProfilePath={(a) => `/jobs/${jobId}/candidates/${a.id}`}
    />
  );
}
