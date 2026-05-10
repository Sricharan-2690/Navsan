import type { AgentResult } from '@/shared/types/domain';

const AGENT_TITLE: Record<string, string> = {
  jd_matcher: 'Resume match',
  jdmatcher: 'Resume match',
  risk_analyzer: 'Risk check',
  risk_analyzer_llm: 'Risk check',
  riskanalyzer: 'Risk check',
  skills_assessor: 'Skills assessment',
  skillsassessor: 'Skills assessment',
  consistency_checker: 'Consistency check',
  consistencychecker: 'Consistency check',
  depth_analyzer: 'Depth profile',
  depthanalyzer: 'Depth profile',
  career_progression: 'Career trajectory',
  careerprogression: 'Career trajectory',
};

function titleFor(agent: AgentResult): string {
  const key = agent.agentName?.toLowerCase().replace(/[\s_-]+/g, '_') ?? '';
  if (AGENT_TITLE[key]) return AGENT_TITLE[key];
  const compact = key.replace(/_/g, '');
  if (AGENT_TITLE[compact]) return AGENT_TITLE[compact];
  return agent.agentName ?? 'AI agent';
}

function firstSentence(text: string | null | undefined): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;
  const match = trimmed.match(/^[^.!?]*[.!?](?:\s|$)/);
  if (match) return match[0].trim();
  if (trimmed.length <= 180) return trimmed;
  return `${trimmed.slice(0, 180).trimEnd()}…`;
}

export function AIEvaluationBreakdown({ agents }: { agents: AgentResult[] }) {
  const cards = agents
    .map((a) => ({ id: a.id, title: titleFor(a), summary: firstSentence(a.reasoningChain) }))
    .filter((c) => Boolean(c.summary));

  if (cards.length === 0) return null;

  return (
    <section className="rounded-md border border-line bg-surface p-6 shadow-sm">
      <div className="mb-4">
        <h3 className="text-[14px] font-semibold tracking-tight text-ink">AI evaluation breakdown</h3>
        <div className="mt-0.5 text-[12.5px] text-muted">
          What each part of our review looked at and concluded.
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {cards.map((c) => (
          <article key={c.id} className="rounded-md border border-line bg-surface-2 p-4">
            <div className="text-[13px] font-semibold text-ink">{c.title}</div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{c.summary}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
