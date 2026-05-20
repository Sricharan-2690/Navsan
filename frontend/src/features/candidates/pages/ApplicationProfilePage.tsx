import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  useApplicationReport,
  useEscalateToHm,
  useRecruiterAction,
} from '@/features/candidates/hooks/useCandidates';
import { useApplicantSiblings } from '@/features/candidates/hooks/useApplicantSiblings';
import {
  availableActions,
  availableEscalations,
} from '@/features/candidates/utils/availableActions';
import {
  ConcernsCard,
  InterviewQuestionsCard,
  SkillsMatchCard,
  StrengthsCard,
} from '@/features/candidates/components/DecisionCard/ClaimColumn';
import { ActivityPanel } from '@/features/candidates/components/DecisionCard/ActivityPanel';
import { DecisionPanel } from '@/features/candidates/components/DecisionCard/DecisionPanel';
import { IdentityRail } from '@/features/candidates/components/DecisionCard/IdentityRail';
import { NotesPanel } from '@/features/candidates/components/DecisionCard/NotesPanel';
import { deriveRecommendation } from '@/features/candidates/utils/recommendation';
import { VerdictBanner } from '@/features/candidates/components/DecisionCard/VerdictBanner';
import { useKeyboardShortcuts } from '@/shared/keyboard/useKeyboardShortcuts';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { canTakeRecruiterDecision } from '@/shared/lib/workflow';
import { isApplicationId } from '@/shared/lib/url-guards';
import type { RecruiterActionType } from '@/shared/types/domain';

export function ApplicationProfilePage() {
  const { jobId, applicationId } = useParams();
  const navigate = useNavigate();
  const reportQuery = useApplicationReport(applicationId);
  const actionMutation = useRecruiterAction(applicationId ?? '');
  const escalateMutation = useEscalateToHm(applicationId ?? '');
  const siblings = useApplicantSiblings(jobId, applicationId);

  const [decision, setDecision] = useState<RecruiterActionType | null>(null);
  const [note, setNote] = useState('');
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalateSuccess, setEscalateSuccess] = useState(false);

  useEffect(() => {
    setDecision(null);
    setNote('');
    setEscalateOpen(false);
    setEscalateSuccess(false);
  }, [applicationId]);

  useEffect(() => {
    if (!escalateSuccess) return;
    const t = setTimeout(() => setEscalateSuccess(false), 4000);
    return () => clearTimeout(t);
  }, [escalateSuccess]);

  const goBack = () => {
    if (jobId) navigate(`/jobs/${jobId}`);
    else navigate('/queue');
  };

  const goNext = () => {
    if (siblings.next) navigate(`/jobs/${jobId}/candidates/${siblings.next.applicationId}`);
    else goBack();
  };

  const goPrev = () => {
    if (siblings.prev) navigate(`/jobs/${jobId}/candidates/${siblings.prev.applicationId}`);
  };

  const openFullReport = () => {
    if (jobId && applicationId) navigate(`/jobs/${jobId}/candidates/${applicationId}/report`);
  };

  const report = reportQuery.data;
  const recommendation = deriveRecommendation(report?.aiReport ?? null);
  const decisionAllowed = canTakeRecruiterDecision(report?.status);
  const actionsForStatus = useMemo(() => availableActions(report?.status), [report?.status]);
  const escalationsForStatus = useMemo(() => availableEscalations(report?.status), [report?.status]);
  const allowedKeys = useMemo(
    () => new Set(actionsForStatus.map((a) => a.hotkey).filter((h): h is string => Boolean(h))),
    [actionsForStatus],
  );
  const allowedKeysSig = useMemo(() => [...allowedKeys].sort().join(','), [allowedKeys]);
  const escalationAllowed = escalationsForStatus.length > 0;

  function handleConfirm() {
    if (!decision) return;
    const targetPath = siblings.next
      ? `/jobs/${jobId}/candidates/${siblings.next.applicationId}`
      : jobId
        ? `/jobs/${jobId}`
        : '/queue';
    actionMutation.mutate(
      { action: decision, reason: note.trim() || undefined },
      { onSuccess: () => navigate(targetPath) },
    );
  }

  function handleEscalate(escalateNote: string) {
    escalateMutation.mutate(
      { target: 'hiring_manager', note: escalateNote.trim() || undefined },
      {
        onSuccess: () => {
          setEscalateOpen(false);
          setEscalateSuccess(true);
        },
      },
    );
  }

  useKeyboardShortcuts(
    {
      Escape: () => goBack(),
      e: () => { if (allowedKeys.has('e')) setDecision('technical_interview'); },
      s: () => { if (allowedKeys.has('s')) setDecision('shortlisted'); },
      r: () => { if (allowedKeys.has('r')) setDecision('rejected'); },
      h: () => { if (allowedKeys.has('h')) setDecision('hr_round'); },
      o: () => { if (allowedKeys.has('o')) setDecision('offer'); },
      a: () => { if (allowedKeys.has('a')) setDecision('selected'); },
      m: () => { if (escalationAllowed) setEscalateOpen(true); },
      'Shift+ArrowRight': (e) => {
        e.preventDefault();
        if (decision) handleConfirm();
        else goNext();
      },
      'Shift+ArrowLeft': (e) => {
        e.preventDefault();
        goPrev();
      },
    },
    [decision, note, allowedKeysSig, applicationId, siblings.next?.applicationId, siblings.prev?.applicationId, escalationAllowed],
  );

  if (!jobId || !applicationId) return <Navigate to="/queue" replace />;
  if (!isApplicationId(applicationId)) return <Navigate to={`/jobs/${jobId}`} replace />;
  if (reportQuery.isLoading) return <LoadingBlock label="Loading candidate report" />;
  if (reportQuery.isError)
    return <ErrorBlock message={reportQuery.error.message} onRetry={() => void reportQuery.refetch()} />;
  if (!report) return null;

  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-6">
      <div className="mb-5 flex items-center gap-3 text-[13px]">
        <Link
          to={`/jobs/${jobId}`}
          className="tb-focus inline-flex items-center gap-1.5 text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {report.job?.title ?? 'Back to role'}
        </Link>
        <span className="text-muted-2">·</span>
        <span className="font-medium text-ink">{report.candidate?.name ?? 'Candidate'}</span>
        <div className="flex-1" />
        {siblings.total > 0 && (
          <span className="font-mono text-[11.5px] text-muted">
            {siblings.position} / {siblings.total}
          </span>
        )}
        <div className="flex gap-1">
          <button
            type="button"
            onClick={goPrev}
            disabled={!siblings.prev}
            title="Previous (⇧←)"
            aria-label="Previous candidate"
            className="tb-focus inline-flex h-7 w-7 items-center justify-center rounded border border-line bg-surface text-muted transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            ←
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={!siblings.next}
            title="Next (⇧→)"
            aria-label="Next candidate"
            className="tb-focus inline-flex h-7 w-7 items-center justify-center rounded border border-line bg-surface text-muted transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)_320px]">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <IdentityRail report={report} jobId={jobId} />
        </div>

        <main className="flex min-w-0 flex-col gap-5">
          <VerdictBanner
            report={report}
            recommendation={recommendation}
            onOpenReport={report.aiReport ? openFullReport : undefined}
          />

          {report.aiReport ? (
            <>
              <SkillsMatchCard diagnostics={report.stage1Diagnostics} />
              <StrengthsCard report={report.aiReport} />
              <ConcernsCard report={report.aiReport} />
              <InterviewQuestionsCard report={report.aiReport} />
            </>
          ) : (
            <div className="rounded-md border border-line bg-surface p-6">
              <h3 className="text-[14px] font-semibold text-ink">Analyzing the interview</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                The AI is still reviewing this candidate's interview. Decisions unlock once it's done.
              </p>
            </div>
          )}
        </main>

        <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          {decisionAllowed ? (
            <DecisionPanel
              status={report.status}
              suggestedAction={recommendation.suggestedAction}
              decision={decision}
              setDecision={setDecision}
              note={note}
              setNote={setNote}
              onConfirm={handleConfirm}
              isPending={actionMutation.isPending}
              onEscalate={handleEscalate}
              isEscalating={escalateMutation.isPending}
              escalateOpen={escalateOpen}
              setEscalateOpen={setEscalateOpen}
            />
          ) : (
            <section className="rounded-md border border-line bg-surface p-4 text-[12.5px] text-muted">
              No recruiter decision available for this status.
            </section>
          )}

          <NotesPanel applicationId={applicationId} />
          <ActivityPanel report={report} />
        </div>
      </div>

      {actionMutation.isError && (
        <div className="fixed bottom-6 left-6 z-20 max-w-md rounded-md border border-bad-100 bg-bad-50 px-4 py-3 text-[13px] text-bad-700 shadow-lg">
          {actionMutation.error.message}
        </div>
      )}

      {escalateMutation.isError && (
        <div className="fixed bottom-6 left-6 z-20 max-w-md rounded-md border border-bad-100 bg-bad-50 px-4 py-3 text-[13px] text-bad-700 shadow-lg">
          Could not escalate: {escalateMutation.error.message}
        </div>
      )}

      {escalateSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 z-20 max-w-md rounded-md border border-good-100 bg-good-50 px-4 py-3 text-[13px] text-good-700 shadow-lg"
        >
          Sent to hiring manager.
        </div>
      )}
    </div>
  );
}
