import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  CircleArrowRight,
  Handshake,
  Mail,
  Phone,
  Sparkles,
  Target,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { useApplicationReport, useRecruiterAction } from '@/features/candidates/hooks/useCandidates';
import { ReportDossier } from '@/features/candidates/components/ReportDossier';
import type { RecruiterActionType, Stage1Diagnostics } from '@/shared/types/domain';
import { Button } from '@/shared/ui/Button';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { StatusChip } from '@/shared/ui/StatusChip';
import { formatScore } from '@/shared/lib/format';
import { canTakeRecruiterDecision, describeWorkflow } from '@/shared/lib/workflow';

function availableActions(status?: string | null): Array<{ type: RecruiterActionType; label: string; icon: React.ReactNode; variant?: 'primary' | 'danger' | 'secondary' }> {
  const value = String(status ?? '').toLowerCase();
  const reject = { type: 'rejected' as const, label: 'Reject', icon: <XCircle className="h-4 w-4" />, variant: 'danger' as const };

  if (value === 'review_ready') {
    return [
      { type: 'shortlisted', label: 'Shortlist', icon: <CheckCircle2 className="h-4 w-4" />, variant: 'primary' },
      reject,
    ];
  }
  if (value === 'shortlisted') {
    return [
      { type: 'technical_interview', label: 'Move to technical interview', icon: <CircleArrowRight className="h-4 w-4" />, variant: 'primary' },
      reject,
    ];
  }
  if (value === 'technical_interview' || value === 'next_stage') {
    return [
      { type: 'hr_round', label: 'Move to HR round', icon: <UsersRound className="h-4 w-4" />, variant: 'primary' },
      reject,
    ];
  }
  if (value === 'hr_round') {
    return [
      { type: 'offer', label: 'Move to offer', icon: <BriefcaseBusiness className="h-4 w-4" />, variant: 'primary' },
      reject,
    ];
  }
  if (value === 'offer') {
    return [
      { type: 'selected', label: 'Mark selected', icon: <Handshake className="h-4 w-4" />, variant: 'primary' },
      reject,
    ];
  }
  return [];
}

function diagnosticsReason(diagnostics?: Stage1Diagnostics | null) {
  if (!diagnostics) return 'No Stage 1 explanation was stored for this application.';
  return diagnostics.gateReason ?? diagnostics.description ?? 'Stage 1 completed without a detailed explanation.';
}

function stageScoreTone(score?: number | null) {
  if (score === null || score === undefined) return 'bg-slate-200';
  if (score >= 75) return 'bg-good';
  if (score >= 55) return 'bg-warn';
  return 'bg-bad';
}

export function ApplicationProfilePage() {
  const { jobId, applicationId } = useParams();
  const [reason, setReason] = useState('');
  const reportQuery = useApplicationReport(applicationId);
  const actionMutation = useRecruiterAction(applicationId ?? '');

  if (!jobId || !applicationId) return <Navigate to="/jobs" replace />;

  const report = reportQuery.data;
  const decisionAllowed = canTakeRecruiterDecision(report?.status);
  const actions = availableActions(report?.status);

  function submitAction(action: RecruiterActionType) {
    actionMutation.mutate({ action, reason });
  }

  return (
    <section className="pb-8">
      <div className="mb-4">
        <Link className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-muted transition hover:text-ink" to={`/jobs/${jobId}`}>
          <ArrowLeft className="h-4 w-4" />
          Role candidates
        </Link>
      </div>
      {reportQuery.isLoading ? <LoadingBlock label="Loading candidate report" /> : null}
      {reportQuery.isError ? <ErrorBlock message={reportQuery.error.message} onRetry={() => void reportQuery.refetch()} /> : null}
      {report ? (
        <>
          <header className="mb-5 overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(135deg,#ffffff_0%,#fff7ed_48%,#eff6ff_100%)] shadow-[0_24px_70px_-52px_rgba(15,23,42,0.75)]">
            <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-accent-line bg-white/75 px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent-hover">
                    <Sparkles className="h-3.5 w-3.5" />
                    Candidate dossier
                  </span>
                  <StatusChip value={report.status} />
                </div>
                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">{report.candidate?.name ?? 'Candidate report'}</h1>
                <div className="mt-3 flex flex-wrap gap-2 text-sm text-muted">
                  {report.candidate?.email ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-1">
                      <Mail className="h-3.5 w-3.5" />
                      {report.candidate.email}
                    </span>
                  ) : null}
                  {report.candidate?.phone ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-1">
                      <Phone className="h-3.5 w-3.5" />
                      {report.candidate.phone}
                    </span>
                  ) : null}
                  {report.job?.title ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-1">
                      <BriefcaseBusiness className="h-3.5 w-3.5" />
                      {report.job.title}
                    </span>
                  ) : null}
                </div>
                <p className="mt-4 max-w-3xl text-sm leading-6 text-muted">
                  {describeWorkflow(report.status, report.stage1Score).detail}
                </p>
                <div className="mt-4 rounded-xl border border-white/75 bg-white/70 p-3 text-sm text-muted">
                  <span className="font-semibold text-ink">Human decision guardrail:</span> AI evidence is advisory. Every shortlist, rejection, interview, offer, and selection remains a recruiter action.
                </div>
              </div>
              <dl className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                {[
                  ['Stage 1', formatScore(report.stage1Score), report.stage1Score],
                  ['Overall', formatScore(report.aiReport?.overallScore), report.aiReport?.overallScore],
                  ['Confidence', report.aiReport?.confidenceLevel ?? 'Pending', null],
                ].map(([label, value, score]) => (
                  <div className="rounded-xl border border-white/75 bg-white/80 p-3 shadow-sm" key={String(label)}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
                    <dd className="mt-2 text-2xl font-bold text-ink">{value}</dd>
                    {typeof score === 'number' ? (
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full rounded-full ${stageScoreTone(score)}`} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </dl>
            </div>
          </header>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <section className="rounded-[18px] border border-line bg-surface p-5 shadow-[0_16px_46px_-44px_rgba(15,23,42,0.75)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-line bg-accent-soft text-accent-hover">
                        <Target className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted">Resume gate</div>
                        <h2 className="text-lg font-semibold text-ink">Stage 1 screening</h2>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      {diagnosticsReason(report.stage1Diagnostics)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-raised px-4 py-3 text-right">
                    <div className="text-xs text-muted">Threshold</div>
                    <div className="text-lg font-semibold text-ink">{formatScore(report.stage1Diagnostics?.threshold)}</div>
                  </div>
                </div>
                {report.stage1Diagnostics ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted">Matched skills</div>
                      <p className="mt-2 text-sm leading-6 text-emerald-950">
                        {report.stage1Diagnostics.matchedSkills.length
                          ? report.stage1Diagnostics.matchedSkills.join(', ')
                          : 'No matched required skills were reported.'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted">Missing skills</div>
                      <p className="mt-2 text-sm leading-6 text-amber-950">
                        {report.stage1Diagnostics.missingSkills.length
                          ? report.stage1Diagnostics.missingSkills.join(', ')
                          : 'No missing skills were reported.'}
                      </p>
                    </div>
                  </div>
                ) : null}
              </section>

              <ReportDossier report={report.aiReport} />
            </div>

            <aside className="sticky top-5 h-max rounded-[18px] border border-line bg-surface p-5 shadow-[0_18px_50px_-46px_rgba(15,23,42,0.75)]">
              <h2 className="text-lg font-semibold text-ink">Hiring decision</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {decisionAllowed
                  ? 'Advance the candidate through the named hiring stages. AI remains advisory; each move is a recruiter decision.'
                  : report.status === 'selected'
                    ? 'Candidate has reached the selected outcome.'
                    : report.status === 'rejected'
                      ? 'Candidate has been rejected by recruiter decision.'
                      : 'Pipeline actions unlock only after Stage 2 finishes and the full report is ready.'}
              </p>
              <div className="mt-4 rounded-xl border border-line bg-raised p-3">
                <div className="flex items-start gap-2 text-sm font-semibold text-ink">
                  <BadgeCheck className="h-4 w-4 text-muted" />
                  <span>Review ready → Shortlisted → Technical interview → HR round → Offer → Selected</span>
                </div>
              </div>
              <label className="mt-4 block">
                <span className="text-sm font-medium text-ink">Decision note</span>
                <span className="mt-1 block text-xs leading-5 text-muted">
                  Optional internal rationale. This is saved with the recruiter action and is not shown to the candidate.
                </span>
                <textarea
                  className="mt-2 min-h-28 w-full rounded-md border border-line px-3 py-2 text-sm outline-none transition placeholder:text-muted focus:border-accent"
                  disabled={!decisionAllowed}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Example: Strong system design signal, but validate Kubernetes ownership in technical round."
                  value={reason}
                />
              </label>
              {actionMutation.isError ? <p className="mt-3 text-sm text-bad">{actionMutation.error.message}</p> : null}
              <div className="mt-4 grid gap-2">
                {actions.map((action) => (
                  <Button
                    disabled={!decisionAllowed || actionMutation.isPending}
                    icon={action.icon}
                    key={action.type}
                    onClick={() => submitAction(action.type)}
                    variant={action.variant}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </section>
  );
}
