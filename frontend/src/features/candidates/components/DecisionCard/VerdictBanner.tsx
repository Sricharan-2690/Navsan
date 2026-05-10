import { ArrowRight, Info } from 'lucide-react';
import { ScoreRing } from '@/shared/ui/ScoreRing';
import type { ApplicationReport } from '@/shared/types/domain';
import type { RecommendationContext } from '@/features/candidates/utils/recommendation';

const OVERALL_INFO =
  'Judged by the AI from the resume score and the interview signals. Not a fixed formula — open Full report to see how each agent contributed.';

const VERDICT_TONE: Record<RecommendationContext['tone'], string> = {
  good: 'border-good-100 bg-good-50',
  warn: 'border-warn-100 bg-warn-50',
  bad: 'border-bad-100 bg-bad-50',
  neutral: 'border-line bg-surface',
};

const VERDICT_LABEL_TONE: Record<RecommendationContext['tone'], string> = {
  good: 'text-good-700',
  warn: 'text-warn-700',
  bad: 'text-bad-700',
  neutral: 'text-ink',
};

function ScoreCell({
  label,
  score,
  caption,
  info,
  onClick,
}: {
  label: string;
  score: number | null | undefined;
  caption?: string | null;
  info?: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'div';
  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      className={
        interactive
          ? 'tb-focus flex items-center gap-3 rounded-md p-1.5 text-left transition hover:bg-surface-2'
          : 'flex items-center gap-3'
      }
    >
      <ScoreRing value={score ?? null} size={48} />
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-muted-2">
          <span>{label}</span>
          {info && (
            <span
              className="inline-flex cursor-help text-muted-2 hover:text-ink"
              aria-label={info}
              title={info}
            >
              <Info className="h-3 w-3" />
            </span>
          )}
        </div>
        {caption && <div className="mt-0.5 text-[11.5px] text-muted">{caption}</div>}
      </div>
    </Tag>
  );
}

export function VerdictBanner({
  report,
  recommendation,
  onOpenReport,
}: {
  report: ApplicationReport;
  recommendation: RecommendationContext;
  onOpenReport?: () => void;
}) {
  const stage1 = report.stage1Score ?? null;
  const threshold = report.stage1Diagnostics?.threshold ?? null;
  const overall = report.aiReport?.overallScore ?? null;

  const stage1Caption =
    typeof threshold === 'number'
      ? typeof stage1 === 'number'
        ? `${stage1 >= threshold ? 'Passed' : 'Below'} · threshold ${Math.round(threshold)}`
        : `Threshold ${Math.round(threshold)}`
      : 'Resume gate';

  const overallCaption = report.aiReport?.confidenceLevel
    ? `${report.aiReport.confidenceLevel} confidence`
    : 'AI confidence';

  return (
    <section className={`rounded-md border ${VERDICT_TONE[recommendation.tone]} p-5 shadow-sm`}>
      <div className="mb-3.5">
        <div className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${VERDICT_LABEL_TONE[recommendation.tone]}`}>
          Verdict
        </div>
        <h2 className="mt-1 text-[18px] font-semibold leading-tight tracking-tight text-ink">
          {recommendation.label}
        </h2>
        {recommendation.summary && (
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{recommendation.summary}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line/60 pt-4">
        <ScoreCell label="Resume" score={stage1} caption={stage1Caption} />
        <ScoreCell
          label="Overall"
          score={overall}
          caption={overallCaption}
          info={OVERALL_INFO}
          onClick={onOpenReport}
        />
        {onOpenReport && (
          <button
            type="button"
            onClick={onOpenReport}
            className="tb-focus ml-auto inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition hover:bg-surface-2"
          >
            Full report
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>
    </section>
  );
}
