import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import { parseJobFromText, parsedToDraft } from '@/features/jobs/services/parseJobApi';
import type { Draft } from '@/features/jobs/createjob/draftTypes';

type StepState = { kind: 'prompt' } | { kind: 'draft'; draft: Draft };

export function CreateJobAiPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<StepState>({ kind: 'prompt' });
  const [prompt, setPrompt] = useState('');

  const draftMutation = useMutation({
    mutationFn: async (input: string) => parsedToDraft(await parseJobFromText(input)),
    onSuccess: (draft) => setStep({ kind: 'draft', draft }),
  });

  function generate() {
    if (!prompt.trim() || draftMutation.isPending) return;
    draftMutation.mutate(prompt);
  }

  if (step.kind === 'draft') {
    return (
      <CreateJobDraftStep
        initialDraft={step.draft}
        onBack={() => setStep({ kind: 'prompt' })}
        backLabel="Edit prompt"
      />
    );
  }

  const errorMessage = draftMutation.error instanceof Error ? draftMutation.error.message : null;

  return (
    <div className="max-w-3xl px-10 py-10">
      <button
        type="button"
        onClick={() => navigate('/jobs/create')}
        className="tb-focus mb-6 text-[13px] text-muted hover:text-ink"
      >
        ← Choose a different start
      </button>
      <div className="mb-2 text-[13px] font-medium text-muted">One-line job spec</div>
      <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink">
        What are you hiring for?
      </h1>
      <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
        Describe the role in a sentence or two. The AI drafts the title, skills, compensation, weights,
        interview questions, and threshold — you review and edit.
      </p>
      <textarea
        autoFocus
        rows={3}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="e.g. A senior backend engineer for our payments team. Go and Postgres, must have shipped distributed systems at scale."
        disabled={draftMutation.isPending}
        className="tb-focus mt-6 w-full resize-y rounded-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink shadow-sm outline-none placeholder:text-muted disabled:opacity-60"
      />
      <div className="mt-3 flex items-center justify-end">
        <button
          type="button"
          onClick={generate}
          disabled={!prompt.trim() || draftMutation.isPending}
          className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {draftMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Drafting…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden /> Draft with AI →
            </>
          )}
        </button>
      </div>

      {errorMessage && !draftMutation.isPending && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-md border border-bad-100 bg-bad-50 px-3 py-2 text-[12.5px] text-bad-700"
        >
          {errorMessage}
        </div>
      )}
    </div>
  );
}
