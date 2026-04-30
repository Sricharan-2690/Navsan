import { useMemo } from 'react';
import type { Candidate } from '@/modules/candidates/types';
import { PipelineCandidatesView } from '@/modules/candidates/components/PipelineCandidatesView';
import { enrichCandidateForPipelineCard } from '@/modules/candidates/utils/enrichCandidateForPipelineCard';
import { useTalentPoolData } from '@/modules/talent-pool/hooks/useTalentPoolData';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { asArray } from '@/shared/utils/asArray';

export function TalentPool() {
  useDocumentTitle('Talent pool · Talent Bridge');
  const candidates = useTalentPoolData();

  const raw = useMemo(
    () => asArray<Candidate>(candidates.data),
    [candidates.data],
  );
  const applicants = useMemo(
    () => raw.map(enrichCandidateForPipelineCard),
    [raw],
  );

  if (candidates.isError) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-3xl font-bold text-foreground">Talent pool</h1>
        <QueryErrorState
          title="Unable to load candidates"
          error={candidates.error}
          onRetry={() => void candidates.refetch()}
        />
      </div>
    );
  }

  return (
    <PipelineCandidatesView
      title="Talent pool"
      subtitle={
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--color-muted)]">
          Browse pipeline-ready profiles. Same view as role applicants — open a
          card for the full profile.
        </p>
      }
      isLoading={candidates.isLoading}
      applicants={applicants}
      resolveProfilePath={(a) => `/candidates/${a.id}`}
    />
  );
}
