import { useMemo } from 'react';
import type { Candidate } from '@/modules/candidates/types';
import { PipelineCandidatesView } from '@/modules/candidates/components/PipelineCandidatesView';
import { enrichCandidateForPipelineCard } from '@/modules/candidates/utils/enrichCandidateForPipelineCard';
import { useCandidatesQuery } from '@/modules/candidates/hooks/useCandidatesQuery';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { asArray } from '@/shared/utils/asArray';

export function CandidateList() {
  useDocumentTitle('Candidates · Talent Bridge');
  const { data, isLoading, isError, error, refetch } = useCandidatesQuery();
  const raw = useMemo(() => asArray<Candidate>(data), [data]);
  const applicants = useMemo(
    () => raw.map(enrichCandidateForPipelineCard),
    [raw],
  );

  if (isError) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 pb-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
          Candidates
        </h1>
        <QueryErrorState
          title="Unable to load candidates"
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <PipelineCandidatesView
      title="Candidates"
      isLoading={isLoading}
      applicants={applicants}
      resolveProfilePath={(a) => `/candidates/${a.id}`}
    />
  );
}
