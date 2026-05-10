import type { BannerTone } from '@/shared/ui/ToneBanner';
import { record, text } from '@/features/candidates/utils/combinedReport';
import type { AiReport, RecruiterActionType } from '@/shared/types/domain';

export type RecommendationContext = {
  tone: BannerTone;
  label: string;
  summary: string;
  suggestedRaw: string | null;
  suggestedAction: RecruiterActionType | null;
};

function toneFromAction(action: RecruiterActionType | null): BannerTone {
  if (!action) return 'warn';
  if (action === 'rejected') return 'neutral';
  return 'good';
}

function classifySuggestion(suggested: string | null): RecruiterActionType | null {
  if (!suggested) return null;
  const v = suggested.toLowerCase();
  if (v.includes('reject')) return 'rejected';
  if (v.includes('technical') || v.includes('interview') || v.includes('advance')) return 'technical_interview';
  if (v.includes('shortlist')) return 'shortlisted';
  if (v.includes('hr_round') || v.includes('hr round')) return 'hr_round';
  if (v.includes('offer')) return 'offer';
  if (v.includes('select')) return 'selected';
  return null;
}

function labelForAction(action: RecruiterActionType | null): string {
  if (!action) return 'Borderline — your call';
  switch (action) {
    case 'rejected':
      return 'AI recommends reject';
    case 'technical_interview':
      return 'Advance to interview';
    case 'shortlisted':
      return 'Shortlist';
    case 'hr_round':
      return 'Move to HR round';
    case 'offer':
      return 'Move to offer';
    case 'selected':
      return 'Mark selected';
    default:
      return 'Borderline — your call';
  }
}

export function deriveRecommendation(report: AiReport | null): RecommendationContext {
  const combined = record(report?.combinedReport);
  const evaluation = record(combined.evaluation_summary);
  const finalDecision = record(combined.final_decision);
  const suggestedRaw =
    text(finalDecision.suggested_action) ??
    text(evaluation.recommendation) ??
    text(finalDecision.decision);
  const suggestedAction = classifySuggestion(suggestedRaw);
  const summary =
    text(evaluation.summary_statement) ??
    text(finalDecision.hiring_manager_note) ??
    report?.summary ??
    'The AI is still reviewing this candidate. The full recommendation will appear here once it finishes.';
  const tone = toneFromAction(suggestedAction);
  return { tone, label: labelForAction(suggestedAction), summary, suggestedRaw, suggestedAction };
}
