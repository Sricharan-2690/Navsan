import { Navigate, useParams } from 'react-router-dom';
import { useApplicationProfileQuery } from '@/modules/candidates/hooks/useApplicationProfileQuery';
import { CandidateProfileView } from '@/modules/candidates/components/CandidateProfileView';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export function JobCandidateProfilePage() {
  const { jobId, applicationId } = useParams<{
    jobId: string;
    applicationId: string;
  }>();
  const { data, isLoading, isError } = useApplicationProfileQuery(applicationId);

  useDocumentTitle(
    data ? `${data.fullName} · Profile · NAVSAN` : 'Candidate · NAVSAN',
  );

  if (!jobId || !applicationId) {
    return <Navigate to="/jobs" replace />;
  }

  if (isLoading) {
    return (
      <p className="text-sm text-[var(--color-muted)]">Loading profile…</p>
    );
  }
  if (isError || !data) {
    return (
      <p className="text-sm text-red-600">Candidate profile could not be loaded.</p>
    );
  }

  return (
    <CandidateProfileView
      profile={data}
      backTo={{
        to: `/jobs/${jobId}`,
        label: 'Back',
      }}
    />
  );
}
