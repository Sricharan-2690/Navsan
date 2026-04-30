import { Link } from 'react-router-dom';
import type { Candidate } from '@/modules/candidates/types';
import { Card } from '@/shared/ui/Card';

type CandidateCardProps = {
  candidate: Candidate;
};

export function CandidateCard({ candidate }: CandidateCardProps) {
  return (
    <Link to={`/candidates/${candidate.id}`} className="block">
      <Card className="transition-shadow hover:shadow-md">
        <h3 className="font-semibold text-[var(--color-foreground)]">
          {candidate.fullName}
        </h3>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {candidate.headline}
        </p>
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          {candidate.location} · {candidate.yearsExperience} yrs
        </p>
      </Card>
    </Link>
  );
}
