import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createJob } from '@/features/jobs/services/jobsApi';
import {
  type CreateJobPayload,
  type OnboardingTrainingOption,
} from '@/features/jobs/services/createJobPayload';
import { Pill } from '@/shared/ui/Pill';
import { ErrorBlock } from '@/shared/ui/StateBlock';
import {
  CURRENCY_OPTIONS,
  EMPLOYMENT_OPTIONS,
  ONBOARDING_OPTIONS,
  WORK_TYPE_OPTIONS,
  draftToPayload,
} from '@/features/jobs/createjob/draftHelpers';
import type { Draft, EmploymentType, WorkType } from '@/features/jobs/createjob/draftTypes';
import { ChipEditor } from './ChipEditor';
import { DraftCard } from './DraftCard';
import { SegmentedToggle } from './SegmentedToggle';
import { Stage2QuestionsCard } from './Stage2QuestionsCard';
import { WeightSlider } from './WeightSlider';

const inputClass =
  'tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none';

export function CreateJobDraftStep({
  initialDraft,
  onBack,
  backLabel = 'Back',
}: {
  initialDraft: Draft;
  onBack: () => void;
  backLabel?: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(initialDraft);

  const publishMutation = useMutation({
    mutationFn: (payload: CreateJobPayload) => createJob(payload),
    onSuccess: async (job) => {
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${job.id}`);
    },
  });

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  function publish() {
    publishMutation.mutate(draftToPayload(draft));
  }

  return (
    <div className="max-w-3xl px-10 py-10">
      <button
        type="button"
        onClick={onBack}
        className="tb-focus mb-5 text-[13px] text-muted hover:text-ink"
      >
        ← {backLabel}
      </button>
      <div className="mb-3 flex items-center gap-2">
        <Pill tone="good">draft ready</Pill>
        <span className="text-[12px] text-muted">review and edit anything before publishing</span>
      </div>

      <div className="flex flex-col gap-3">
        <DraftCard label="Title">
          <input
            type="text"
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            className="tb-focus w-full bg-transparent text-[20px] font-semibold tracking-tight text-ink outline-none"
          />
        </DraftCard>

        <DraftCard label="Where & seniority">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[12px] text-muted">Location</div>
              <input
                type="text"
                value={draft.location}
                onChange={(e) => set('location', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Seniority</div>
              <input
                type="text"
                value={draft.seniority}
                onChange={(e) => set('seniority', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Department</div>
              <input
                type="text"
                value={draft.department}
                onChange={(e) => set('department', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Work type</div>
              <select
                value={draft.workType}
                onChange={(e) => set('workType', e.target.value as WorkType)}
                className={inputClass}
              >
                {WORK_TYPE_OPTIONS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Employment type</div>
              <select
                value={draft.employmentType}
                onChange={(e) => set('employmentType', e.target.value as EmploymentType)}
                className={inputClass}
              >
                {EMPLOYMENT_OPTIONS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </DraftCard>

        <DraftCard label="Core skills (must-have)">
          <ChipEditor values={draft.coreSkills} onChange={(v) => set('coreSkills', v)} tone="good" />
        </DraftCard>

        <DraftCard label="Nice-to-haves">
          <ChipEditor values={draft.niceToHave} onChange={(v) => set('niceToHave', v)} tone="neutral" />
        </DraftCard>

        <DraftCard
          label="Skill matching mode"
          hint="Strict locks must-have skills exactly. Flexible accepts adjacent skills across categories."
        >
          <SegmentedToggle
            value={draft.skillMatching}
            onChange={(v) => set('skillMatching', v)}
            options={[
              { value: 'strict', label: 'Strict' },
              { value: 'flexible', label: 'Flexible' },
            ]}
          />
          {draft.skillMatching === 'strict' ? (
            <div className="mt-4 flex flex-col gap-3">
              <div>
                <div className="mb-1 text-[12px] text-muted">Tool proficiencies</div>
                <ChipEditor
                  values={draft.toolProficiencies}
                  onChange={(v) => set('toolProficiencies', v)}
                  tone="neutral"
                  placeholder="e.g. Datadog, Terraform"
                />
              </div>
              <div>
                <div className="mb-1 text-[12px] text-muted">Soft skills</div>
                <ChipEditor
                  values={draft.softSkills}
                  onChange={(v) => set('softSkills', v)}
                  tone="neutral"
                  placeholder="e.g. Ownership"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {draft.flexibleCategories.map((cat, idx) => (
                <div key={cat.name}>
                  <div className="mb-1 text-[12px] text-muted">{cat.name}</div>
                  <ChipEditor
                    values={cat.skills}
                    onChange={(v) => {
                      const next = draft.flexibleCategories.map((c, i) =>
                        i === idx ? { ...c, skills: v } : c,
                      );
                      set('flexibleCategories', next);
                    }}
                    tone="neutral"
                  />
                </div>
              ))}
            </div>
          )}
        </DraftCard>

        <DraftCard label="Compensation & experience" hint="Inferred from seniority — edit if needed.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <div className="mb-1 text-[12px] text-muted">Currency</div>
              <select
                value={draft.salaryCurrency}
                onChange={(e) => set('salaryCurrency', e.target.value)}
                className={inputClass}
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Salary min</div>
              <input
                type="number"
                min={0}
                value={draft.salaryMin}
                onChange={(e) => set('salaryMin', Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Salary max</div>
              <input
                type="number"
                min={0}
                value={draft.salaryMax}
                onChange={(e) => set('salaryMax', Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Years of experience</div>
              <input
                type="number"
                min={0}
                value={draft.requiredExperienceYears}
                onChange={(e) => set('requiredExperienceYears', Number(e.target.value))}
                className={inputClass}
              />
            </div>
          </div>
        </DraftCard>

        <DraftCard label="Timeline">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[12px] text-muted">Opening date</div>
              <input
                type="date"
                value={draft.openingDate}
                onChange={(e) => set('openingDate', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1 text-[12px] text-muted">Closing date</div>
              <input
                type="date"
                value={draft.closingDate}
                onChange={(e) => set('closingDate', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </DraftCard>

        <DraftCard label="Evaluation weights" hint="How much each dimension counts in the Stage 1 score (1–10).">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <WeightSlider label="Technical skills" value={draft.evalTechnical} onChange={(v) => set('evalTechnical', v)} />
            <WeightSlider label="Communication" value={draft.evalCommunication} onChange={(v) => set('evalCommunication', v)} />
            <WeightSlider label="Cultural fit" value={draft.evalCulturalFit} onChange={(v) => set('evalCulturalFit', v)} />
            <WeightSlider label="Domain knowledge" value={draft.evalDomain} onChange={(v) => set('evalDomain', v)} />
          </div>
        </DraftCard>

        <DraftCard label="Match threshold" hint="Candidates below this score are filtered out unless you override.">
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={50}
              max={95}
              value={draft.threshold}
              onChange={(e) => set('threshold', Number(e.target.value))}
              className="flex-1"
            />
            <span className="font-mono text-[13px] font-semibold text-ink">{draft.threshold}%</span>
          </div>
        </DraftCard>

        <DraftCard label="Disqualifiers" hint="Hard nos. Candidates matching any of these are auto-filtered.">
          <ChipEditor
            values={draft.disqualifiers}
            onChange={(v) => set('disqualifiers', v)}
            tone="bad"
            placeholder="e.g. No production experience"
          />
        </DraftCard>

        <Stage2QuestionsCard
          initial={draft.stage2Questions}
          onChange={(next) => set('stage2Questions', next)}
        />

        <DraftCard label="Onboarding" hint="How quickly we expect this hire to ramp.">
          <select
            value={draft.onboardingTraining}
            onChange={(e) => set('onboardingTraining', e.target.value as OnboardingTrainingOption)}
            className={inputClass}
          >
            {ONBOARDING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </DraftCard>
      </div>

      {publishMutation.isError && (
        <div className="mt-4">
          <ErrorBlock message={publishMutation.error.message} />
        </div>
      )}

      <div className="mt-6 flex items-center gap-2">
        <button
          type="button"
          onClick={publish}
          disabled={publishMutation.isPending}
          className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {publishMutation.isPending ? 'Publishing…' : 'Publish role'}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-2"
        >
          {backLabel}
        </button>
      </div>
    </div>
  );
}
