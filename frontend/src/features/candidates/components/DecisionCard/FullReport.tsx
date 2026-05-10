import { Pill } from '@/shared/ui/Pill';
import { cn } from '@/shared/ui/cn';
import { array, isRecord, number, record, text } from '@/features/candidates/utils/combinedReport';
import { titleize } from '@/shared/lib/format';
import type { AgentResult, AiReport } from '@/shared/types/domain';
import { AIEvaluationBreakdown } from '@/features/candidates/components/DecisionCard/AIEvaluationBreakdown';

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-sm">
      <div className="mb-3.5">
        <h3 className="text-[14px] font-semibold tracking-tight text-ink">{title}</h3>
        {subtitle && <div className="mt-0.5 text-[12.5px] text-muted">{subtitle}</div>}
      </div>
      {children}
    </section>
  );
}

function findAgent(agents: AgentResult[], names: string[]) {
  const normalized = names.map((n) => n.toLowerCase());
  return agents.find((agent) => normalized.some((n) => agent.agentName.toLowerCase().includes(n)));
}

function severityTone(severity: string | null): 'warn' | 'bad' | 'neutral' {
  if (!severity) return 'neutral';
  const v = severity.toLowerCase();
  if (v.includes('high') || v.includes('critical') || v.includes('severe')) return 'bad';
  if (v.includes('med') || v.includes('moderate') || v.includes('warn')) return 'warn';
  return 'neutral';
}

export function RisksAndGapsCard({
  combinedReport,
  agents,
}: {
  combinedReport: Record<string, unknown>;
  agents: AgentResult[];
}) {
  const riskAgent = findAgent(agents, ['risk']);
  const result = record(riskAgent?.result);
  const riskSignals = array(result.risk_signals ?? result.risks);
  const missingSkills = array(combinedReport.missing_skills);
  const riskPenalty = record(record(combinedReport.score_breakdown).risk_penalty);
  const reasoning = text(riskPenalty.reasoning);

  if (riskSignals.length === 0 && missingSkills.length === 0 && !reasoning) return null;

  return (
    <SectionCard title="Risks and gaps" subtitle="Watch areas surfaced by the risk agent.">
      {reasoning && <p className="mb-4 text-[12.5px] leading-relaxed text-muted">{reasoning}</p>}
      {riskSignals.length > 0 && (
        <div className="mb-4 flex flex-col gap-2.5">
          {riskSignals.map((item, i) => {
            const signal = record(item);
            const label =
              text(signal.risk_type ?? signal.type ?? signal.signal_type) ??
              titleize(text(signal.category) ?? 'Risk signal');
            const description = text(signal.description) ?? text(signal.evidence);
            const severity = text(signal.severity);
            return (
              <div
                key={i}
                className="rounded-md border border-warn-100 bg-warn-50 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="text-[13px] font-semibold text-warn-700">{label}</div>
                  {severity && (
                    <Pill tone={severityTone(severity)}>{severity}</Pill>
                  )}
                </div>
                {description && (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink">{description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
      {missingSkills.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Missing skills
          </div>
          <div className="flex flex-wrap gap-1.5">
            {missingSkills.map((s, i) => {
              const label = text(s);
              if (!label) return null;
              return (
                <Pill key={i} tone="warn">
                  {label}
                </Pill>
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-surface-2 p-3">
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-2">{label}</div>
      <div className="mt-1.5 font-mono text-[20px] font-semibold leading-none text-ink">{value}</div>
    </div>
  );
}

export function ConsistencyCard({ agents }: { agents: AgentResult[] }) {
  const consistencyAgent = findAgent(agents, ['consistency']);
  if (!consistencyAgent) return null;
  const result = record(consistencyAgent.result);
  const inconsistencies = array(result.inconsistencies);
  const probes = array(result.areas_to_probe);
  const verified = text(result.verified_claims_count);
  const inconsistentCount = text(result.inconsistencies_count);
  const missingCount = text(result.missing_claims_count);

  if (
    inconsistencies.length === 0 &&
    probes.length === 0 &&
    !verified &&
    !inconsistentCount &&
    !missingCount
  ) {
    return null;
  }

  return (
    <SectionCard title="Consistency checks" subtitle="Resume claims vs. interview audio.">
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <KpiCard label="Verified" value={verified ?? '—'} />
        <KpiCard label="Inconsistent" value={inconsistentCount ?? '—'} />
        <KpiCard label="Missing" value={missingCount ?? '—'} />
      </div>
      {inconsistencies.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {inconsistencies.map((item, i) => {
            const issue = record(item);
            const topic = text(issue.topic) ?? titleize(text(issue.type) ?? 'Inconsistency');
            const description =
              text(issue.description) ??
              text(record(issue.judgment_confidence).limiting_factor);
            const severity = text(issue.severity);
            return (
              <div key={i} className="rounded-md border border-line bg-surface-2 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="text-[13px] font-semibold text-ink">{topic}</div>
                  {severity && <Pill tone={severityTone(severity)}>{severity}</Pill>}
                </div>
                {description && (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
      {probes.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Probe further
          </div>
          <div className="flex flex-wrap gap-1.5">
            {probes.map((item, i) => {
              const label = text(record(item).topic) ?? text(item);
              if (!label) return null;
              return (
                <Pill key={i} tone="neutral">
                  {label}
                </Pill>
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

export function InterviewPlanCard({ combinedReport }: { combinedReport: Record<string, unknown> }) {
  const guidance = record(combinedReport.interview_guidance);
  const recommendedRound = text(guidance.recommended_round);
  const focusAreas = array(guidance.focus_areas);
  const riskQuestions = array(guidance.risk_validation_questions);

  if (!recommendedRound && focusAreas.length === 0 && riskQuestions.length === 0) return null;

  return (
    <SectionCard
      title="Interview plan"
      subtitle={recommendedRound ? `Recommended round: ${titleize(recommendedRound)}` : undefined}
    >
      {focusAreas.length > 0 && (
        <div className="mb-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Focus areas
          </div>
          <div className="flex flex-wrap gap-1.5">
            {focusAreas.map((item, i) => {
              const label =
                text(record(item).area) ??
                text(record(item).topic) ??
                text(item);
              if (!label) return null;
              return (
                <Pill key={i} tone="accent">
                  {label}
                </Pill>
              );
            })}
          </div>
        </div>
      )}
      {riskQuestions.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Risk-validation questions
          </div>
          <ol className="flex flex-col gap-3">
            {riskQuestions.map((item, i) => {
              const q = record(item);
              const questionText = text(q.question) ?? text(item);
              if (!questionText) return null;
              const why = text(q.why ?? q.purpose ?? q.reason);
              return (
                <li key={i} className="flex gap-3">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-semibold text-ink">
                    {i + 1}
                  </span>
                  <div>
                    <div className="text-[13.5px] leading-relaxed text-ink">{questionText}</div>
                    {why && (
                      <div className="mt-1 text-[12px] leading-relaxed text-muted">
                        <span className="font-medium text-muted-2">why:</span> {why}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </SectionCard>
  );
}

function depthTone(score: number | null): string {
  if (score == null) return 'bg-muted-2';
  if (score >= 85) return 'bg-good';
  if (score >= 70) return 'bg-warn';
  return 'bg-muted-2';
}

export function DepthProfileCard({ agents }: { agents: AgentResult[] }) {
  const depthAgent = findAgent(agents, ['depth', 'skills']);
  if (!depthAgent) return null;
  const result = record(depthAgent.result);
  const depthBreakdown = record(result.depth_breakdown);
  const entries = Object.entries(depthBreakdown).filter(([, value]) => isRecord(value));
  const behavioral = record(result.behavioral_assessment);
  const calibration = array(result.calibration_signals);

  if (entries.length === 0 && Object.keys(behavioral).length === 0 && calibration.length === 0) {
    return null;
  }

  return (
    <SectionCard
      title="Depth profile"
      subtitle="Demonstrated seniority, experience, and domain depth."
    >
      {entries.length > 0 && (
        <div className="mb-4 flex flex-col gap-3">
          {entries.map(([topic, raw]) => {
            const item = record(raw);
            const score = number(item.score);
            const level = text(item.depth_level) ?? text(item.level);
            return (
              <div key={topic}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-[12.5px] font-medium capitalize text-ink">
                    {titleize(topic)}
                    {level && <span className="ml-1.5 text-[11.5px] text-muted-2">· {level}</span>}
                  </span>
                  <span className="font-mono text-[12.5px] font-medium text-ink">
                    {score == null ? '—' : `${score}%`}
                  </span>
                </div>
                <div className="h-1 overflow-hidden rounded bg-surface-2">
                  <div
                    className={cn('h-full rounded', depthTone(score))}
                    style={{ width: `${score ?? 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {Object.keys(behavioral).length > 0 && (
        <div className="mb-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Behavioral signals
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(behavioral).map(([key, value]) => {
              const label = text(value);
              if (!label) return null;
              return (
                <Pill key={key} tone="neutral">
                  {titleize(key)}: {label}
                </Pill>
              );
            })}
          </div>
        </div>
      )}
      {calibration.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
            Calibration notes
          </div>
          <div className="flex flex-col gap-2.5">
            {calibration.map((item, i) => {
              const signal = record(item);
              const topic = text(signal.topic);
              const claimed = text(signal.claimed_level);
              const demonstrated = text(signal.demonstrated_level);
              const direction = text(signal.direction);
              return (
                <div key={i} className="rounded-md border border-line bg-surface-2 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      {topic ?? 'Calibration signal'}
                    </span>
                    {direction && <Pill tone="neutral">{titleize(direction)}</Pill>}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    Claimed {claimed ?? 'unknown'}; demonstrated {demonstrated ?? 'unknown'}.
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

export function FullReport({ report }: { report: AiReport | null }) {
  if (!report) {
    return (
      <SectionCard title="Full report not ready">
        <p className="text-[13px] leading-relaxed text-muted">
          The AI hasn't finished analyzing this interview yet. Recruiter decisions stay
          locked until the full report is ready.
        </p>
      </SectionCard>
    );
  }

  const combined = record(report.combinedReport);

  return (
    <div className="flex flex-col gap-4">
      <RisksAndGapsCard combinedReport={combined} agents={report.agentResults} />
      <ConsistencyCard agents={report.agentResults} />
      <InterviewPlanCard combinedReport={combined} />
      <DepthProfileCard agents={report.agentResults} />
      <AIEvaluationBreakdown agents={report.agentResults} />
    </div>
  );
}
