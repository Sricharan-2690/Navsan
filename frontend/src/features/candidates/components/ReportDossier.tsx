import type { ReactNode } from 'react';
import {
  BadgeCheck,
  Brain,
  ChevronRight,
  FileSearch,
  Gauge,
  ListChecks,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AgentResult, AiReport } from '@/shared/types/domain';
import { formatScore, titleize } from '@/shared/lib/format';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function number(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value <= 1 ? Math.round(value * 100) : Math.round(value);
}

function shortJson(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return 'Unavailable';
  }
}

function findAgent(agents: AgentResult[], names: string[]) {
  const normalized = names.map((name) => name.toLowerCase());
  return agents.find((agent) => normalized.some((name) => agent.agentName.toLowerCase().includes(name)));
}

function scoreTone(score?: number | null) {
  if (score === null || score === undefined) return 'bg-slate-200';
  if (score >= 75) return 'bg-good';
  if (score >= 55) return 'bg-warn';
  return 'bg-bad';
}

function ShellSection({
  children,
  eyebrow,
  icon,
  title,
}: {
  children: ReactNode;
  eyebrow?: string;
  icon: ReactNode;
  title: string;
}) {
  return (
    <section className="rounded-[18px] border border-line bg-surface p-5 shadow-[0_16px_46px_-44px_rgba(15,23,42,0.75)]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent-line bg-accent-soft text-accent-hover">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          {eyebrow ? <div className="text-xs font-semibold uppercase tracking-wide text-muted">{eyebrow}</div> : null}
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          {children}
        </div>
      </div>
    </section>
  );
}

function ScorePill({ label, value }: { label: string; value?: number | null }) {
  return (
    <div className="rounded-lg border border-line bg-raised p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <span className="text-sm font-bold text-ink">{formatScore(value)}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full ${scoreTone(value)}`} style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
      </div>
    </div>
  );
}

function SignalCard({ label, note, value }: { label: string; note?: string | null; value?: number | string | null }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-raised p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-2 text-2xl font-bold leading-none text-ink">
        {typeof value === 'number' ? formatScore(value) : value ?? 'Pending'}
      </div>
      {note ? <p className="mt-2 text-xs leading-5 text-muted">{note}</p> : null}
    </div>
  );
}

function TextList({ empty, items, tone = 'neutral' }: { empty: string; items: unknown[]; tone?: 'neutral' | 'good' | 'warn' }) {
  const values = items.map(text).filter((item): item is string => Boolean(item));
  if (values.length === 0) return <p className="mt-3 text-sm text-muted">{empty}</p>;
  const toneClass =
    tone === 'good'
      ? 'border-emerald-100 bg-emerald-50 text-emerald-900'
      : tone === 'warn'
        ? 'border-amber-100 bg-amber-50 text-amber-900'
        : 'border-line bg-raised text-ink';
  return (
    <ul className="mt-3 grid gap-2">
      {values.map((item) => (
        <li className={`rounded-lg border px-3 py-2 text-sm leading-5 ${toneClass}`} key={item}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function MiniChipList({ items }: { items: unknown[] }) {
  const values = items.map(text).filter((item): item is string => Boolean(item));
  if (values.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {values.slice(0, 8).map((item) => (
        <span className="max-w-full break-words rounded-full border border-line bg-raised px-2.5 py-1 text-xs font-medium text-muted" key={item}>
          {item}
        </span>
      ))}
    </div>
  );
}

function Synthesis({ report, combinedReport }: { report: AiReport; combinedReport: Record<string, unknown> }) {
  const evaluation = record(combinedReport.evaluation_summary);
  const finalDecision = record(combinedReport.final_decision);
  const justification = record(finalDecision.justification);
  const summary = text(evaluation.summary_statement) ?? text(finalDecision.hiring_manager_note) ?? report.summary;
  const decision = text(evaluation.recommendation ?? finalDecision.decision) ?? 'advisory';
  const strengths = array(combinedReport.strengths).length ? array(combinedReport.strengths) : array(justification.strengths);
  const concerns = array(justification.concerns).length ? array(justification.concerns) : array(combinedReport.missing_skills);

  return (
    <section className="overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(135deg,#ffffff_0%,#fff7ed_50%,#eff6ff_100%)] shadow-[0_24px_70px_-52px_rgba(15,23,42,0.75)]">
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-line bg-white/75 px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent-hover">
            <Sparkles className="h-3.5 w-3.5" />
            AI advisory synthesis
          </div>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-ink">Candidate signal summary</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">{summary}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-line bg-white/75 px-3 py-1.5 text-xs font-semibold text-ink">
              Recommendation: {titleize(decision)}
            </span>
            <span className="rounded-full border border-line bg-white/75 px-3 py-1.5 text-xs font-semibold text-muted">
              Confidence: {report.confidenceLevel ?? 'Pending'}
            </span>
            {report.llmProvider ? (
              <span className="rounded-full border border-line bg-white/75 px-3 py-1.5 text-xs font-semibold text-muted">
                Provider: {report.llmProvider}
              </span>
            ) : null}
          </div>
        </div>
        <div className="rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted">Overall score</div>
          <div className="mt-3 flex items-end gap-2">
            <span className="text-5xl font-bold tracking-tight text-ink">{formatScore(report.overallScore)}</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full rounded-full ${scoreTone(report.overallScore)}`} style={{ width: `${Math.max(0, Math.min(100, report.overallScore ?? 0))}%` }} />
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">AI informs the report. Recruiters own every hiring decision.</p>
        </div>
      </div>
      <div className="grid border-t border-white/70 bg-white/55 p-4 md:grid-cols-2">
        <div className="border-b border-line pb-4 md:border-b-0 md:border-r md:pb-0 md:pr-4">
          <div className="text-sm font-semibold text-ink">Strengths</div>
          <TextList empty="No strengths were reported." items={strengths} tone="good" />
        </div>
        <div className="pt-4 md:pl-4 md:pt-0">
          <div className="text-sm font-semibold text-ink">Concerns to validate</div>
          <TextList empty="No concerns were reported." items={concerns} tone="warn" />
        </div>
      </div>
    </section>
  );
}

function ScoreBreakdown({ combinedReport }: { combinedReport: Record<string, unknown> }) {
  const breakdown = record(combinedReport.score_breakdown);
  const entries = Object.entries(breakdown).filter(([key, value]) => key !== 'final_score' && isRecord(value));

  if (entries.length === 0) return null;

  return (
    <ShellSection eyebrow="Evidence weighted" icon={<Brain className="h-4 w-4" />} title="Role fit and skills depth">
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {entries.map(([key, raw]) => {
          const item = record(raw);
          const score = number(item.score);
          return (
            <div className="rounded-lg border border-line bg-raised p-3" key={key}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">{titleize(key)}</h3>
                  {text(item.reasoning) ? <p className="mt-1 text-xs leading-5 text-muted">{text(item.reasoning)}</p> : null}
                </div>
                <span className="shrink-0 text-sm font-bold text-ink">{formatScore(score)}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${scoreTone(score)}`} style={{ width: `${Math.max(0, Math.min(100, score ?? 0))}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </ShellSection>
  );
}

function DepthSection({ depthAgent }: { depthAgent?: AgentResult }) {
  const result = record(depthAgent?.result);
  const depthBreakdown = record(result.depth_breakdown);
  const entries = Object.entries(depthBreakdown).filter(([, value]) => isRecord(value));
  const behavioral = record(result.behavioral_assessment);
  const calibration = array(result.calibration_signals);

  if (!depthAgent && entries.length === 0) return null;

  return (
    <ShellSection eyebrow="Demonstrated expertise" icon={<Gauge className="h-4 w-4" />} title="Depth profile">
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {entries.slice(0, 8).map(([topic, raw]) => {
          const item = record(raw);
          return (
            <ScorePill
              key={topic}
              label={`${topic} (${text(item.depth_level) ?? 'depth unknown'})`}
              value={number(item.score)}
            />
          );
        })}
      </div>
      {Object.keys(behavioral).length ? (
        <div className="mt-4">
          <div className="text-sm font-semibold text-ink">Behavioral signals</div>
          <MiniChipList items={Object.entries(behavioral).map(([key, value]) => `${titleize(key)}: ${text(value) ?? shortJson(value)}`)} />
        </div>
      ) : null}
      {calibration.length ? (
        <div className="mt-4">
          <div className="text-sm font-semibold text-ink">Calibration notes</div>
          <div className="mt-3 grid gap-2">
            {calibration.slice(0, 4).map((item, index) => {
              const signal = record(item);
              return (
                <div className="rounded-lg border border-line bg-raised p-3 text-sm" key={index}>
                  <div className="font-semibold text-ink">{text(signal.topic) ?? 'Calibration signal'}</div>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Claimed {text(signal.claimed_level) ?? 'unknown'}; demonstrated {text(signal.demonstrated_level) ?? 'unknown'}.
                    {text(signal.direction) ? ` ${titleize(text(signal.direction) ?? '')}.` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </ShellSection>
  );
}

function RiskSection({ combinedReport, riskAgent }: { combinedReport: Record<string, unknown>; riskAgent?: AgentResult }) {
  const riskResult = record(riskAgent?.result);
  const riskSignals = array(riskResult.risk_signals ?? riskResult.risks);
  const missingSkills = array(combinedReport.missing_skills);
  const riskPenalty = record(record(combinedReport.score_breakdown).risk_penalty);

  return (
    <ShellSection eyebrow="Watch areas" icon={<ShieldAlert className="h-4 w-4" />} title="Risks and gaps">
      {text(riskPenalty.reasoning) ? <p className="mt-3 text-sm leading-6 text-muted">{text(riskPenalty.reasoning)}</p> : null}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="text-sm font-semibold text-ink">Risk signals</div>
          {riskSignals.length ? (
            <div className="mt-3 grid gap-2">
              {riskSignals.slice(0, 5).map((item, index) => {
                const signal = record(item);
                return (
                  <div className="rounded-lg border border-amber-100 bg-amber-50/70 p-3 text-sm" key={`${text(signal.risk_type ?? signal.type) ?? 'risk'}-${index}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-amber-950">{titleize(text(signal.risk_type ?? signal.type ?? signal.signal_type) ?? 'Risk signal')}</div>
                      {text(signal.severity) ? <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold text-amber-800">{text(signal.severity)}</span> : null}
                    </div>
                    <p className="mt-1 leading-5 text-amber-900">{text(signal.description) ?? text(signal.evidence) ?? shortJson(item)}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No concrete risk signals were reported.</p>
          )}
        </div>
        <div>
          <div className="text-sm font-semibold text-ink">Missing skills</div>
          <TextList empty="No missing skills were reported." items={missingSkills} tone="warn" />
        </div>
      </div>
    </ShellSection>
  );
}

function ConsistencySection({ consistencyAgent }: { consistencyAgent?: AgentResult }) {
  const result = record(consistencyAgent?.result);
  const inconsistencies = array(result.inconsistencies);
  const probes = array(result.areas_to_probe);

  return (
    <ShellSection eyebrow="Resume vs interview" icon={<FileSearch className="h-4 w-4" />} title="Consistency checks">
      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        <SignalCard label="Verified claims" value={text(result.verified_claims_count) ?? 'Pending'} />
        <SignalCard label="Inconsistencies" value={text(result.inconsistencies_count) ?? 'Pending'} />
        <SignalCard label="Missing claims" value={text(result.missing_claims_count) ?? 'Pending'} />
      </div>
      {inconsistencies.length ? (
        <div className="mt-4 grid gap-2">
          {inconsistencies.slice(0, 4).map((item, index) => {
            const issue = record(item);
            return (
              <div className="rounded-lg border border-line bg-raised p-3 text-sm" key={`${text(issue.topic) ?? 'issue'}-${index}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-ink">{text(issue.topic) ?? titleize(text(issue.type) ?? 'Consistency issue')}</div>
                  {text(issue.severity) ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-warn">{text(issue.severity)}</span> : null}
                </div>
                <p className="mt-1 leading-5 text-muted">{text(issue.description) ?? text(record(issue.judgment_confidence).limiting_factor) ?? shortJson(item)}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">No inconsistencies were reported.</p>
      )}
      {probes.length ? (
        <div className="mt-4">
          <div className="text-sm font-semibold text-ink">Probe further</div>
          <MiniChipList items={probes.map((item) => text(record(item).topic) ?? shortJson(item))} />
        </div>
      ) : null}
    </ShellSection>
  );
}

function InterviewQuestions({ combinedReport }: { combinedReport: Record<string, unknown> }) {
  const guidance = record(combinedReport.interview_guidance);
  const questions = array(guidance.suggested_questions);
  const focusAreas = array(guidance.focus_areas);
  const riskQuestions = array(guidance.risk_validation_questions);
  const allQuestions = [...questions, ...riskQuestions];

  return (
    <ShellSection eyebrow={text(guidance.recommended_round) ?? 'Next interview'} icon={<MessageSquareText className="h-4 w-4" />} title="Interview plan">
      {focusAreas.length ? (
        <>
          <div className="mt-3 text-sm font-semibold text-ink">Focus areas</div>
          <MiniChipList items={focusAreas.map((item) => text(record(item).area) ?? shortJson(item))} />
        </>
      ) : null}
      {allQuestions.length ? (
        <div className="mt-4 grid gap-3">
          {allQuestions.slice(0, 6).map((item, index) => {
            const question = record(item);
            return (
              <div className="rounded-lg border border-line bg-raised p-3" key={index}>
                <div className="flex items-start gap-2">
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <div className="text-sm font-semibold text-ink">{text(question.question) ?? shortJson(item)}</div>
                    {text(question.purpose ?? question.reason) ? <p className="mt-1 text-xs leading-5 text-muted">{text(question.purpose ?? question.reason)}</p> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">No interview questions were generated yet.</p>
      )}
    </ShellSection>
  );
}

function AgentCards({ agents }: { agents: AgentResult[] }) {
  return (
    <ShellSection eyebrow="EU AI Act traceability" icon={<ListChecks className="h-4 w-4" />} title="Agent evidence cards">
      {agents.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Agent reasoning appears after Stage 2 analysis completes.</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {agents.map((agent) => (
            <article className="rounded-xl border border-line bg-raised p-4" key={agent.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-ink">{agent.agentName}</h3>
                  <p className="mt-1 text-xs text-muted">
                    Score {formatScore(agent.score)} · Confidence {formatScore(agent.confidenceScore)}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${scoreTone(agent.score)}`} style={{ width: `${Math.max(0, Math.min(100, agent.score ?? 0))}%` }} />
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">{agent.reasoningChain || 'No reasoning chain supplied.'}</p>
            </article>
          ))}
        </div>
      )}
    </ShellSection>
  );
}

export function ReportDossier({ report }: { report: AiReport | null }) {
  if (!report) {
    return (
      <ShellSection eyebrow="Pending" icon={<BadgeCheck className="h-4 w-4" />} title="Full report not ready">
        <p className="mt-3 text-sm leading-6 text-muted">
          Stage 2 analysis has not produced a complete dossier yet. Recruiter decisions stay locked until the full report is ready.
        </p>
      </ShellSection>
    );
  }

  const combinedReport = report.combinedReport;
  const riskAgent = findAgent(report.agentResults, ['risk']);
  const consistencyAgent = findAgent(report.agentResults, ['consistency']);
  const depthAgent = findAgent(report.agentResults, ['depth', 'skills']);

  return (
    <div className="space-y-5">
      <Synthesis combinedReport={combinedReport} report={report} />
      <ScoreBreakdown combinedReport={combinedReport} />
      <div className="grid gap-5 xl:grid-cols-2">
        <RiskSection combinedReport={combinedReport} riskAgent={riskAgent} />
        <ConsistencySection consistencyAgent={consistencyAgent} />
      </div>
      <DepthSection depthAgent={depthAgent} />
      <InterviewQuestions combinedReport={combinedReport} />
      <AgentCards agents={report.agentResults} />
    </div>
  );
}
