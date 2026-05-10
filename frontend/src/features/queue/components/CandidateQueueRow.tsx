import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@/shared/ui/Avatar';
import { Pill, type PillTone } from '@/shared/ui/Pill';
import { ScoreRing } from '@/shared/ui/ScoreRing';
import { KbdHint } from '@/shared/ui/KbdHint';
import { cn } from '@/shared/ui/cn';
import type { QueueBucketKey, QueueCandidate } from '@/features/queue/hooks/useQueueCandidates';

const toneByBucket: Record<QueueBucketKey, PillTone> = {
  advance: 'good',
  borderline: 'warn',
  in_progress: 'neutral',
  reject: 'neutral',
};

const avatarToneByBucket: Record<QueueBucketKey, 'good' | 'warn' | 'neutral'> = {
  advance: 'good',
  borderline: 'warn',
  in_progress: 'neutral',
  reject: 'neutral',
};

export const CandidateQueueRow = memo(function CandidateQueueRow({
  candidate,
  focused,
  showRoleChip = true,
}: {
  candidate: QueueCandidate;
  focused?: boolean;
  showRoleChip?: boolean;
}) {
  const navigate = useNavigate();
  const isReject = candidate.bucket === 'reject';
  const open = () => navigate(`/jobs/${candidate.jobId}/candidates/${candidate.applicationId}`);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className={cn(
        'group flex cursor-pointer items-start justify-between gap-5 rounded-md border border-line bg-surface px-5 py-4 shadow-sm transition',
        isReject && 'border-line bg-surface-2 shadow-none',
        focused && 'ring-1 ring-ink ring-offset-0',
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3.5">
        <Avatar name={candidate.name} size={40} tone={avatarToneByBucket[candidate.bucket]} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-ink">{candidate.name}</span>
            {showRoleChip && <Pill tone="neutral">{candidate.jobTitle}</Pill>}
          </div>
          <div className="mt-0.5 truncate text-[13px] text-muted">
            {candidate.email}
            {candidate.stage1Diagnostics?.gateReason && (
              <>
                {' · '}
                <span className="text-ink">{candidate.stage1Diagnostics.gateReason}</span>
              </>
            )}
          </div>
          {candidate.stage1Diagnostics?.matchedSkills && candidate.stage1Diagnostics.matchedSkills.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {candidate.stage1Diagnostics.matchedSkills.slice(0, 4).map((skill) => (
                <Pill key={skill} tone={toneByBucket[candidate.bucket]}>
                  {skill}
                </Pill>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-shrink-0 items-center gap-3 pt-0.5">
        <ScoreRing value={candidate.overallScore ?? candidate.stage1Score ?? null} size={42} />
        {focused && (
          <span className="hidden items-center gap-1 text-[11px] text-muted lg:inline-flex">
            <KbdHint label="Press Enter">↵</KbdHint>
            open
          </span>
        )}
      </div>
    </div>
  );
});
