import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import { emptyDraft } from '@/features/jobs/createjob/draftHelpers';

export function CreateJobScratchPage() {
  const navigate = useNavigate();
  const initialDraft = useMemo(() => emptyDraft(), []);
  return (
    <CreateJobDraftStep
      initialDraft={initialDraft}
      onBack={() => navigate('/jobs/create')}
      backLabel="Choose a different start"
    />
  );
}
