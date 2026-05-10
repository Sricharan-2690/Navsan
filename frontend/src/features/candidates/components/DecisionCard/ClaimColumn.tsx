import { Pill } from '@/shared/ui/Pill';
import { array, record, text } from '@/features/candidates/utils/combinedReport';
import type { AiReport, Stage1Diagnostics } from '@/shared/types/domain';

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
    <section className="rounded-md border border-line bg-surface p-6 shadow-sm">
      <div className="mb-3.5">
        <h3 className="text-[14px] font-semibold tracking-tight text-ink">{title}</h3>
        {subtitle && <div className="mt-0.5 text-[12.5px] text-muted">{subtitle}</div>}
      </div>
      {children}
    </section>
  );
}

function ClaimList({ items, tone }: { items: string[]; tone: 'good' | 'warn' }) {
  const markBg = tone === 'good' ? 'bg-good' : 'bg-warn';
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((claim, i) => (
        <li key={i} className="flex gap-3">
          <span className={`w-[3px] flex-shrink-0 rounded-sm ${markBg}`} aria-hidden />
          <span className="text-[14px] leading-relaxed text-ink">{claim}</span>
        </li>
      ))}
    </ul>
  );
}

export function StrengthsCard({ report }: { report: AiReport }) {
  const combined = record(report.combinedReport);
  const finalDecision = record(combined.final_decision);
  const justification = record(finalDecision.justification);
  const items = (array(combined.strengths).length > 0 ? array(combined.strengths) : array(justification.strengths))
    .map(text)
    .filter((s): s is string => Boolean(s));

  if (items.length === 0) return null;

  return (
    <SectionCard title="Why this is a yes" subtitle="Each claim links to evidence the AI extracted.">
      <ClaimList items={items} tone="good" />
    </SectionCard>
  );
}

export function ConcernsCard({ report }: { report: AiReport }) {
  const combined = record(report.combinedReport);
  const finalDecision = record(combined.final_decision);
  const justification = record(finalDecision.justification);
  const items = (array(justification.concerns).length > 0
    ? array(justification.concerns)
    : array(combined.missing_skills)
  )
    .map(text)
    .filter((s): s is string => Boolean(s));

  if (items.length === 0) return null;

  return (
    <SectionCard title="What gave the AI pause" subtitle="Surface these in your interview.">
      <ClaimList items={items} tone="warn" />
    </SectionCard>
  );
}

export function SkillsMatchCard({ diagnostics }: { diagnostics?: Stage1Diagnostics | null }) {
  if (!diagnostics) return null;
  const matched = diagnostics.matchedSkills ?? [];
  const missing = diagnostics.missingSkills ?? [];
  if (matched.length === 0 && missing.length === 0) return null;

  return (
    <SectionCard title="Skills match">
      <div className="flex flex-wrap gap-1.5">
        {matched.map((skill) => (
          <Pill key={`m-${skill}`} tone="good">
            ✓ {skill}
          </Pill>
        ))}
        {missing.map((skill) => (
          <Pill key={`x-${skill}`} tone="warn">
            missing · {skill}
          </Pill>
        ))}
      </div>
    </SectionCard>
  );
}

export function InterviewQuestionsCard({ report }: { report: AiReport }) {
  const combined = record(report.combinedReport);
  const guidance = record(combined.interview_guidance);
  const questions = array(guidance.suggested_questions);
  if (questions.length === 0) return null;

  return (
    <SectionCard
      title="If you advance them, ask this"
      subtitle="Generated from the gaps and strengths above."
    >
      <ol className="flex flex-col gap-3.5">
        {questions.slice(0, 5).map((item, i) => {
          const q = record(item);
          const questionText = text(q.question);
          if (!questionText) return null;
          const why = text(q.why ?? q.purpose ?? q.reason);
          return (
            <li key={i} className="flex gap-3">
              <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-semibold text-ink">
                {i + 1}
              </span>
              <div>
                <div className="text-[14px] leading-relaxed text-ink">{questionText}</div>
                {why && (
                  <div className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    <span className="font-medium text-muted-2">why:</span> {why}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </SectionCard>
  );
}
