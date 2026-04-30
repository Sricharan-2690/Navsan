import { useParams } from 'react-router-dom';
import { useCandidateProfileQuery } from '@/modules/candidates/hooks/useCandidateProfileQuery';
import { CandidateProfileView } from '@/modules/candidates/components/CandidateProfileView';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export function CandidateDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useCandidateProfileQuery(id);

  useDocumentTitle(
    data ? `${data.fullName} · Profile · NAVSAN` : 'Candidate · NAVSAN',
  );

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
      backTo={{ to: '/candidates', label: 'Back to candidates' }}
    />
  );
}
