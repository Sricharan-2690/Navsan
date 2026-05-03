import { Navigate, useParams } from 'react-router-dom';
import { useCandidate } from '@/features/candidates/hooks/useCandidates';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';

export function CandidateDetailPage() {
  const { id } = useParams();
  const candidateQuery = useCandidate(id);

  if (!id) return <Navigate to="/candidates" replace />;

  return (
    <section className="max-w-3xl">
      {candidateQuery.isLoading ? <LoadingBlock label="Loading candidate" /> : null}
      {candidateQuery.isError ? <ErrorBlock message={candidateQuery.error.message} onRetry={() => void candidateQuery.refetch()} /> : null}
      {candidateQuery.data ? (
        <>
          <div className="mb-6">
            <h1 className="text-2xl font-semibold">{candidateQuery.data.name}</h1>
            <p className="mt-1 text-sm text-muted">{candidateQuery.data.email || 'No email on record'}</p>
          </div>
          <div className="rounded-md border border-line bg-surface p-5">
            <dl className="grid gap-4 md:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Phone</dt><dd className="mt-1">{candidateQuery.data.phone || 'Not provided'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Location</dt><dd className="mt-1">{candidateQuery.data.location || 'Not provided'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Current role</dt><dd className="mt-1">{candidateQuery.data.headline || 'Not provided'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Experience</dt><dd className="mt-1">{candidateQuery.data.yearsExperience ?? 'Not provided'}</dd></div>
            </dl>
          </div>
          <div className="mt-6">
            <EmptyBlock title="Open a job-specific report for actions" detail="Recruiter decisions are tied to applications, so shortlist/reject/next-stage actions live on the role applicant view." />
          </div>
        </>
      ) : null}
    </section>
  );
}
