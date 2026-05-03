import {
  AlertTriangle,
  Award,
  BriefcaseBusiness,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createJob } from '@/features/jobs/services/jobsApi';
import {
  buildCreateJobPayload,
  buildDraftJobDescriptionHtml,
  INITIAL_CREATE_JOB_FORM,
  mergeCoreSkills,
  type CreateJobWizardSnapshot,
  type OnboardingTrainingOption,
  type SkillMatchingMode,
} from '@/features/jobs/services/createJobPayload';
import { Button } from '@/shared/ui/Button';
import { ErrorBlock } from '@/shared/ui/StateBlock';
import { cn } from '@/shared/ui/cn';

type StepId =
  | 'overview'
  | 'profile'
  | 'skills'
  | 'scoring'
  | 'signals'
  | 'bonus'
  | 'review';

type Step = {
  id: StepId;
  label: string;
  detail: string;
  icon: typeof BriefcaseBusiness;
};

const steps: Step[] = [
  { id: 'overview', label: 'Job details', detail: 'Role, team, timing', icon: BriefcaseBusiness },
  { id: 'profile', label: 'Hiring profile', detail: 'Experience and ramp', icon: GraduationCap },
  { id: 'skills', label: 'Skills', detail: 'Strict or flexible match', icon: Wrench },
  { id: 'scoring', label: 'Scoring', detail: 'Assessment weights', icon: CheckSquare },
  { id: 'signals', label: 'Review signals', detail: 'Risks to inspect', icon: AlertTriangle },
  { id: 'bonus', label: 'Bonus criteria', detail: 'Helpful extras', icon: Award },
  { id: 'review', label: 'Review JD', detail: 'Publish-ready draft', icon: FileText },
];

const workTypes: CreateJobWizardSnapshot['workType'][] = ['Hybrid', 'Remote', 'Onsite'];
const employmentTypes: CreateJobWizardSnapshot['employmentType'][] = ['Full-time', 'Part-time', 'Contract', 'Internship'];

const onboardingOptions: Array<{ value: OnboardingTrainingOption; label: string; detail: string }> = [
  { value: 'immediate', label: 'Immediate contribution', detail: 'Candidate should be productive quickly.' },
  { value: 'short_ramp', label: 'Short ramp-up', detail: 'Some team and domain context is expected.' },
  { value: 'moderate_ramp', label: 'Moderate ramp-up', detail: 'Learning time is acceptable before full ownership.' },
  { value: 'full_training', label: 'Structured training', detail: 'Role can support deeper onboarding.' },
];

const skillModes: Array<{ value: SkillMatchingMode; label: string; detail: string }> = [
  {
    value: 'flexible',
    label: 'Flexible skill matching',
    detail: 'Adjacent and transferable skills can contribute to the match score.',
  },
  {
    value: 'strict',
    label: 'Strict skill matching',
    detail: 'Specific role-critical skills carry more screening weight. Recruiters still make final decisions.',
  },
];

function updateArrayValue(values: string[], index: number, nextValue: string): string[] {
  return values.map((value, currentIndex) => (currentIndex === index ? nextValue : value));
}

function removeArrayValue(values: string[], index: number): string[] {
  const nextValues = values.filter((_, currentIndex) => currentIndex !== index);
  return nextValues.length ? nextValues : [''];
}

function StepIcon({ step, active, complete }: { step: Step; active: boolean; complete: boolean }) {
  const Icon = step.icon;
  return (
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
        active && 'border-accent bg-accent text-accent-ink',
        complete && !active && 'border-emerald-200 bg-emerald-50 text-good',
        !active && !complete && 'border-line bg-surface text-muted',
      )}
    >
      {complete && !active ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
    </span>
  );
}

function Field({
  label,
  children,
  hint,
  required,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">
        {label}
        {required ? <span className="ml-1 text-bad">*</span> : null}
      </span>
      <div className="mt-1">{children}</div>
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <input
      className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm outline-none transition focus:border-accent"
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      required={required}
      aria-required={required}
      type={type}
      value={value}
    />
  );
}

function SelectInput<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: T[];
}) {
  return (
    <select
      className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm outline-none transition focus:border-accent"
      onChange={(event) => onChange(event.target.value as T)}
      value={value}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

function OptionCard<T extends string>({
  selected,
  label,
  detail,
  value,
  onSelect,
}: {
  selected: boolean;
  label: string;
  detail: string;
  value: T;
  onSelect: (value: T) => void;
}) {
  return (
    <button
      className={cn(
        'rounded-md border p-4 text-left transition hover:border-accent-line hover:bg-accent-soft',
        selected ? 'border-accent bg-accent-soft' : 'border-line bg-white',
      )}
      onClick={() => onSelect(value)}
      type="button"
    >
      <span className="block text-sm font-semibold text-ink">{label}</span>
      <span className="mt-1 block text-xs leading-5 text-muted">{detail}</span>
    </button>
  );
}

function ChipInputList({
  label,
  values,
  placeholder,
  onChange,
  hint,
}: {
  label: string;
  values: string[];
  placeholder: string;
  onChange: (values: string[]) => void;
  hint?: string;
}) {
  const workingValues = values.length ? values : [''];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">{label}</p>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        <Button
          icon={<Plus className="h-4 w-4" />}
          onClick={() => onChange([...workingValues, ''])}
          variant="ghost"
        >
          Add
        </Button>
      </div>
      <div className="space-y-2">
        {workingValues.map((value, index) => (
          <div className="flex gap-2" key={`${label}-${index}`}>
            <input
              className="h-10 flex-1 rounded-md border border-line bg-white px-3 text-sm outline-none transition focus:border-accent"
              onChange={(event) => onChange(updateArrayValue(workingValues, index, event.target.value))}
              placeholder={placeholder}
              value={value}
            />
            <Button
              aria-label={`Remove ${label} item ${index + 1}`}
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => onChange(removeArrayValue(workingValues, index))}
              variant="ghost"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function WeightSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-md border border-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">{label}</span>
        <span className="rounded-sm border border-accent-line bg-accent-soft px-2 py-1 text-xs font-semibold text-accent-hover">
          {value}/10
        </span>
      </div>
      <input
        className="w-full accent-[var(--tb-accent)]"
        max={10}
        min={1}
        onChange={(event) => onChange(Number(event.target.value))}
        type="range"
        value={value}
      />
    </div>
  );
}

function thresholdTone(value: number): { label: string; detail: string } {
  if (value < 55) {
    return {
      label: 'Broad intake',
      detail: 'More candidates reach Stage 2. Useful when the role can support ramp-up or adjacent skills.',
    };
  }
  if (value > 80) {
    return {
      label: 'Strict screen',
      detail: 'Only very close matches reach Stage 2. Use when audio review capacity is limited.',
    };
  }
  return {
    label: 'Balanced screen',
    detail: 'Candidates at or above this score are invited to Stage 2 while recruiters stay in control.',
  };
}

function ThresholdControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const tone = thresholdTone(value);
  const normalized = Math.min(100, Math.max(1, Math.round(value)));

  return (
    <div className="rounded-md border border-line bg-white p-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ink">Stage 1 progression threshold</span>
            <span className="rounded-sm border border-accent-line bg-accent-soft px-2 py-1 text-xs font-semibold text-accent-hover">
              {normalized}%
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-muted">
            Candidates with a Stage 1 resume score at or above this value are invited to Stage 2. Candidates below it stay in recruiter review history and do not see the decision on the status page.
          </p>
        </div>
        <label className="w-full md:w-28">
          <span className="sr-only">Stage 1 progression threshold</span>
          <input
            className="h-10 w-full rounded-md border border-line bg-raised px-3 text-sm font-semibold outline-none transition focus:border-accent"
            max={100}
            min={1}
            onChange={(event) => onChange(Number(event.target.value))}
            type="number"
            value={normalized}
          />
        </label>
      </div>
      <div className="mt-4">
        <input
          aria-label="Stage 1 progression threshold"
          className="w-full accent-[var(--tb-accent)]"
          max={100}
          min={1}
          onChange={(event) => onChange(Number(event.target.value))}
          type="range"
          value={normalized}
        />
        <div className="mt-2 flex justify-between text-[11px] font-medium uppercase tracking-wide text-muted">
          <span>Broader</span>
          <span>Balanced</span>
          <span>Stricter</span>
        </div>
      </div>
      <div className="mt-4 rounded-md border border-accent-line bg-accent-soft px-3 py-2">
        <p className="text-xs font-semibold text-accent-hover">{tone.label}</p>
        <p className="mt-1 text-xs leading-5 text-muted">{tone.detail}</p>
      </div>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  detail,
  icon,
}: {
  eyebrow: string;
  title: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-accent-line bg-accent-soft text-accent-hover">
        {icon}
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{eyebrow}</p>
        <h2 className="mt-1 text-xl font-semibold text-ink">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{detail}</p>
      </div>
    </div>
  );
}

function parsePositiveNumber(value: string): number | null {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function CreateJobPage() {
  const [form, setForm] = useState<CreateJobWizardSnapshot>(INITIAL_CREATE_JOB_FORM);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [descriptionHtml, setDescriptionHtml] = useState('');
  const [validationMessage, setValidationMessage] = useState('');
  const editorRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createJob,
    onSuccess: async (job) => {
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${job.id}`);
    },
  });

  const currentStep = steps[currentStepIndex];
  const coreSkills = useMemo(() => mergeCoreSkills(form), [form]);

  function update<K extends keyof CreateJobWizardSnapshot>(key: K, value: CreateJobWizardSnapshot[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setValidationMessage('');
  }

  function validateStep(stepId: StepId): string | null {
    if (stepId === 'overview') {
      if (!form.jobTitle.trim()) return 'Add a role title before continuing.';
      if (!form.department.trim()) return 'Add a department or team before continuing.';
      if (!form.openingDate.trim()) return 'Add the job opening date before continuing.';
      if (!form.closingDate.trim()) return 'Add the job closing date before continuing.';
      if (new Date(form.closingDate) < new Date(form.openingDate)) {
        return 'Closing date cannot be earlier than opening date.';
      }
    }
    if (stepId === 'profile') {
      const experience = parsePositiveNumber(form.requiredExperienceYears);
      const salaryMin = parsePositiveNumber(form.salaryMin);
      const salaryMax = parsePositiveNumber(form.salaryMax);
      if (experience === null) return 'Add the expected experience in years.';
      if (salaryMin === null) return 'Add the salary minimum.';
      if (salaryMax === null) return 'Add the salary maximum.';
      if (salaryMax < salaryMin) return 'Salary maximum cannot be lower than salary minimum.';
      if (!form.salaryCurrency.trim()) return 'Add the salary currency.';
    }
    if (stepId === 'skills' && coreSkills.length === 0) {
      return 'Add at least one skill area or required skill.';
    }
    return null;
  }

  function prepareReviewDraft() {
    if (!descriptionHtml.trim()) {
      const generatedHtml = buildDraftJobDescriptionHtml(form);
      setDescriptionHtml(generatedHtml);
      window.setTimeout(() => {
        if (editorRef.current) editorRef.current.innerHTML = generatedHtml;
      }, 0);
    }
  }

  function validateBeforeStep(targetIndex: number): boolean {
    for (let index = 0; index < targetIndex; index += 1) {
      const message = validateStep(steps[index].id);
      if (message) {
        setCurrentStepIndex(index);
        setValidationMessage(message);
        return false;
      }
    }
    return true;
  }

  function goToStep(targetIndex: number) {
    if (targetIndex <= currentStepIndex) {
      setCurrentStepIndex(targetIndex);
      setValidationMessage('');
      return;
    }
    if (!validateBeforeStep(targetIndex)) return;
    if (steps[targetIndex].id === 'review') prepareReviewDraft();
    setCurrentStepIndex(targetIndex);
    setValidationMessage('');
  }

  function goNext() {
    const message = validateStep(currentStep.id);
    if (message) {
      setValidationMessage(message);
      return;
    }
    if (currentStep.id === 'bonus') prepareReviewDraft();
    setCurrentStepIndex((index) => Math.min(index + 1, steps.length - 1));
    setValidationMessage('');
  }

  function goBack() {
    setCurrentStepIndex((index) => Math.max(index - 1, 0));
    setValidationMessage('');
  }

  function refreshDraft() {
    const generatedHtml = buildDraftJobDescriptionHtml(form);
    setDescriptionHtml(generatedHtml);
    if (editorRef.current) editorRef.current.innerHTML = generatedHtml;
  }

  function submit() {
    if (!validateBeforeStep(steps.length - 1)) return;
    const finalDescriptionHtml = descriptionHtml.trim() || buildDraftJobDescriptionHtml(form);
    mutation.mutate(buildCreateJobPayload(form, finalDescriptionHtml));
  }

  return (
    <section>
      <div className="mb-5">
        <Link className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink" to="/jobs">
          <ChevronLeft className="h-4 w-4" />
          Jobs
        </Link>
      </div>

      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Create job</h1>
          <p className="mt-1 text-sm text-muted">
            Define the role, screening priorities, and the draft description recruiters will publish.
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs text-muted">
          Stage 1 threshold: {form.matchThreshold}%. AI is advisory; recruiters decide.
        </div>
      </div>

      {mutation.isError ? (
        <div className="mb-4">
          <ErrorBlock message={mutation.error.message} />
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-md border border-line bg-surface p-3">
          <div className="space-y-1">
            {steps.map((step, index) => {
              const active = index === currentStepIndex;
              const complete = index < currentStepIndex;
              return (
                <button
                  className={cn(
                    'flex w-full items-start gap-3 rounded-md px-3 py-3 text-left transition',
                    active ? 'bg-accent-soft' : 'hover:bg-raised',
                  )}
                  key={step.id}
                  onClick={() => goToStep(index)}
                  type="button"
                >
                  <StepIcon active={active} complete={complete} step={step} />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{step.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{step.detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="rounded-md border border-line bg-surface p-5">
          {validationMessage ? (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-warn">
              {validationMessage}
            </div>
          ) : null}

          {currentStep.id === 'overview' ? (
            <div>
              <SectionHeader
                detail="Capture the details recruiters need before opening the role to candidates."
                eyebrow="Step 1"
                icon={<BriefcaseBusiness className="h-5 w-5" />}
                title="Role basics"
              />
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Role title" required>
                  <TextInput
                    onChange={(value) => update('jobTitle', value)}
                    placeholder="Senior React Engineer"
                    required
                    value={form.jobTitle}
                  />
                </Field>
                <Field label="Department" required>
                  <TextInput
                    onChange={(value) => update('department', value)}
                    placeholder="Engineering"
                    required
                    value={form.department}
                  />
                </Field>
                <Field label="Work arrangement">
                  <SelectInput onChange={(value) => update('workType', value)} options={workTypes} value={form.workType} />
                </Field>
                <Field label="Employment type">
                  <SelectInput
                    onChange={(value) => update('employmentType', value)}
                    options={employmentTypes}
                    value={form.employmentType}
                  />
                </Field>
                <Field label="Opening date" required>
                  <TextInput onChange={(value) => update('openingDate', value)} required type="date" value={form.openingDate} />
                </Field>
                <Field label="Closing date" required>
                  <TextInput onChange={(value) => update('closingDate', value)} required type="date" value={form.closingDate} />
                </Field>
              </div>
            </div>
          ) : null}

          {currentStep.id === 'profile' ? (
            <div>
              <SectionHeader
                detail="Set the role seniority and commercial context without overcomplicating the first slice."
                eyebrow="Step 2"
                icon={<Clock className="h-5 w-5" />}
                title="Hiring profile"
              />
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Experience years" hint="Use a single expected value for now. Example: 4" required>
                  <TextInput
                    onChange={(value) => update('requiredExperienceYears', value)}
                    placeholder="4"
                    required
                    type="number"
                    value={form.requiredExperienceYears}
                  />
                </Field>
                <Field label="Salary minimum" required>
                  <TextInput onChange={(value) => update('salaryMin', value)} placeholder="1800000" required type="number" value={form.salaryMin} />
                </Field>
                <Field label="Salary maximum" required>
                  <TextInput onChange={(value) => update('salaryMax', value)} placeholder="2800000" required type="number" value={form.salaryMax} />
                </Field>
                <Field label="Currency" required>
                  <TextInput onChange={(value) => update('salaryCurrency', value)} placeholder="INR" required value={form.salaryCurrency} />
                </Field>
              </div>
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                {onboardingOptions.map((option) => (
                  <OptionCard
                    detail={option.detail}
                    key={option.value}
                    label={option.label}
                    onSelect={(value) => update('onboardingTraining', value)}
                    selected={form.onboardingTraining === option.value}
                    value={option.value}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {currentStep.id === 'skills' ? (
            <div>
              <SectionHeader
                detail="This controls how the backend receives core skills and requirements. It does not create automatic hiring decisions."
                eyebrow="Step 3"
                icon={<Wrench className="h-5 w-5" />}
                title="Skill matching"
              />
              <div className="mb-5 grid gap-3 md:grid-cols-2">
                {skillModes.map((mode) => (
                  <OptionCard
                    detail={mode.detail}
                    key={mode.value}
                    label={mode.label}
                    onSelect={(value) => update('skillMatching', value)}
                    selected={form.skillMatching === mode.value}
                    value={mode.value}
                  />
                ))}
              </div>
              {form.skillMatching === 'strict' ? (
                <div className="grid gap-5">
                  <ChipInputList
                    hint="Skills that should be directly present for a strong Stage 1 score."
                    label="Must-have skills"
                    onChange={(values) => update('mustHaveSkills', values)}
                    placeholder="React"
                    values={form.mustHaveSkills}
                  />
                  <ChipInputList
                    label="Tools and platforms"
                    onChange={(values) => update('toolProficiencies', values)}
                    placeholder="PostgreSQL"
                    values={form.toolProficiencies}
                  />
                  <ChipInputList
                    label="Soft skills"
                    onChange={(values) => update('softSkills', values)}
                    placeholder="Stakeholder communication"
                    values={form.softSkills}
                  />
                </div>
              ) : (
                <div className="space-y-5">
                  {form.flexibleCategories.map((category, index) => (
                    <div className="rounded-md border border-line bg-raised p-4" key={category.name}>
                      <ChipInputList
                        hint="Candidates can match through any combination in this area."
                        label={category.name}
                        onChange={(values) =>
                          update(
                            'flexibleCategories',
                            form.flexibleCategories.map((item, currentIndex) =>
                              currentIndex === index ? { ...item, skills: values } : item,
                            ),
                          )
                        }
                        placeholder={category.name === 'Frontend' ? 'React' : 'Skill'}
                        values={category.skills}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {currentStep.id === 'scoring' ? (
            <div>
              <SectionHeader
                detail="Set who progresses to Stage 2, then tune how the full report weighs the candidate evidence."
                eyebrow="Step 4"
                icon={<Target className="h-5 w-5" />}
                title="Screening and evaluation"
              />
              <ThresholdControl
                onChange={(value) => update('matchThreshold', Math.min(100, Math.max(1, Math.round(value))))}
                value={form.matchThreshold}
              />
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <WeightSlider
                  label="Technical skills"
                  onChange={(value) => update('evalWeightTechnical', value)}
                  value={form.evalWeightTechnical}
                />
                <WeightSlider
                  label="Communication"
                  onChange={(value) => update('evalWeightCommunication', value)}
                  value={form.evalWeightCommunication}
                />
                <WeightSlider
                  label="Team fit"
                  onChange={(value) => update('evalWeightCulturalFit', value)}
                  value={form.evalWeightCulturalFit}
                />
                <WeightSlider
                  label="Domain knowledge"
                  onChange={(value) => update('evalWeightDomain', value)}
                  value={form.evalWeightDomain}
                />
              </div>
            </div>
          ) : null}

          {currentStep.id === 'signals' ? (
            <div>
              <SectionHeader
                detail="Signals can lower fit or require closer inspection, but they should be reviewed by a recruiter before any outcome."
                eyebrow="Step 5"
                icon={<AlertTriangle className="h-5 w-5" />}
                title="Signals to review carefully"
              />
              <ChipInputList
                hint="Examples: inconsistent role dates, missing required authorization, no production experience with a critical tool."
                label="Review signals"
                onChange={(values) => update('disqualifiers', values)}
                placeholder="Signal to inspect"
                values={form.disqualifiers}
              />
            </div>
          ) : null}

          {currentStep.id === 'bonus' ? (
            <div>
              <SectionHeader
                detail="These help rank strong candidates, but should not bury otherwise promising applicants."
                eyebrow="Step 6"
                icon={<Award className="h-5 w-5" />}
                title="Nice-to-have criteria"
              />
              <ChipInputList
                label="Helpful extras"
                onChange={(values) => update('niceToHaves', values)}
                placeholder="Open-source contribution, domain exposure, mentoring experience"
                values={form.niceToHaves}
              />
            </div>
          ) : null}

          {currentStep.id === 'review' ? (
            <div>
              <SectionHeader
                detail="Generated from your inputs. Review and edit before publishing the job."
                eyebrow="Step 7"
                icon={<FileText className="h-5 w-5" />}
                title="Draft job description"
              />
              <div className="mb-4 flex flex-col gap-3 rounded-md border border-line bg-raised p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm font-semibold text-ink">{coreSkills.length} core skills mapped</p>
                  <p className="mt-1 text-xs text-muted">
                    Payload includes salary, dates, skill mode, Stage 1 threshold, scoring weights, review signals, and nice-to-haves.
                  </p>
                </div>
                <Button icon={<Sparkles className="h-4 w-4" />} onClick={refreshDraft}>
                  Regenerate draft
                </Button>
              </div>
              <div
                className="min-h-80 rounded-md border border-line bg-white px-4 py-3 text-sm leading-6 outline-none focus:border-accent"
                contentEditable
                dangerouslySetInnerHTML={{ __html: descriptionHtml || buildDraftJobDescriptionHtml(form) }}
                onBlur={(event) => setDescriptionHtml(event.currentTarget.innerHTML)}
                ref={editorRef}
                suppressContentEditableWarning
              />
            </div>
          ) : null}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            {currentStepIndex > 0 ? (
              <Button disabled={mutation.isPending} icon={<ChevronLeft className="h-4 w-4" />} onClick={goBack}>
                Back
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              {currentStep.id !== 'review' ? (
                <Button icon={<ChevronRight className="h-4 w-4" />} onClick={goNext} variant="primary">
                  Continue
                </Button>
              ) : (
                <Button
                  disabled={mutation.isPending}
                  icon={mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  onClick={submit}
                  variant="primary"
                >
                  {mutation.isPending ? 'Creating...' : 'Create job'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
