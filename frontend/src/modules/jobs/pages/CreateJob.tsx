import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { buildCreateJobPayload, createJob } from '@/modules/jobs/services/jobService';
import type { OnboardingTrainingOption, SkillMatchingMode } from '@/modules/jobs/types';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { cn } from '@/shared/utils/cn';

// --- Types ---

type WorkType = 'Remote' | 'Onsite' | 'Hybrid';
type EmploymentType = 'Full-time' | 'Part-time' | 'Contract' | 'Internship';

type JobWizardForm = {
  // Step 1
  jobTitle: string;
  department: string;
  workType: WorkType;
  employmentType: EmploymentType;
  requiredExperienceYears: string;
  salaryMin: string;
  salaryMax: string;
  /** ISO 4217, e.g. INR, USD */
  salaryCurrency: string;
  openingDate: string;
  closingDate: string;
  // Step 2
  skillMatching: SkillMatchingMode;
  onboardingTraining: OnboardingTrainingOption;
  // Step 3
  mustHaveSkills: string[];
  toolProficiencies: string[];
  softSkills: string[];
  flexibleCategories: { name: string; skills: string[] }[];
  // Step 4 — evaluation weights 1–10
  evalWeightTechnical: number;
  evalWeightCommunication: number;
  evalWeightCulturalFit: number;
  evalWeightDomain: number;
  // Step 5
  disqualifiers: string[];
  // Step 6
  niceToHaves: string[];
};

const INITIAL_FORM: JobWizardForm = {
  jobTitle: '',
  department: '',
  workType: 'Hybrid',
  employmentType: 'Full-time',
  requiredExperienceYears: '',
  salaryMin: '',
  salaryMax: '',
  salaryCurrency: 'INR',
  openingDate: '',
  closingDate: '',
  skillMatching: 'flexible',
  onboardingTraining: 'immediate',
  mustHaveSkills: [],
  toolProficiencies: [],
  softSkills: [],
  flexibleCategories: [
    { name: 'Frontend', skills: [] },
    { name: 'Backend', skills: [] },
    { name: 'Databases', skills: [] },
    { name: 'Cloud & DevOps', skills: [] },
  ],
  evalWeightTechnical: 8,
  evalWeightCommunication: 7,
  evalWeightCulturalFit: 8,
  evalWeightDomain: 5,
  disqualifiers: [''],
  niceToHaves: [''],
};

const STEPS = [
  { n: 1, id: 'overview', label: 'Job Details', icon: Briefcase },
  { n: 2, id: 'profile', label: 'Hiring Preferences', icon: GraduationCap },
  { n: 3, id: 'skills', label: 'Required Skills', icon: Wrench },
  { n: 4, id: 'eval', label: 'Scoring Criteria', icon: CheckSquare },
  { n: 5, id: 'flags', label: 'Disqualifiers', icon: AlertTriangle },
  { n: 6, id: 'preferred', label: 'Bonus Qualifications', icon: Award },
  { n: 7, id: 'generate', label: 'Generate JD', icon: Sparkles },
  { n: 8, id: 'review', label: 'Review and Edit', icon: FileText },
] as const;

const ONBOARDING_OPTIONS: {
  id: OnboardingTrainingOption;
  label: string;
  sub: string;
  icon: typeof Zap;
}[] = [
    {
      id: 'immediate',
      label: 'Immediate',
      sub: 'Plug & play candidate.',
      icon: Zap,
    },
    {
      id: 'short_ramp',
      label: 'Short ramp-up',
      sub: '1–2 weeks of context.',
      icon: Clock,
    },
    {
      id: 'moderate_ramp',
      label: 'Moderate ramp-up',
      sub: '1 month training.',
      icon: Target,
    },
    {
      id: 'full_training',
      label: 'Full training',
      sub: 'Extensive onboarding.',
      icon: Award,
    },
  ];

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildDraftJdHtml(data: JobWizardForm): string {
  const bullets = (items: string[]) =>
    items.filter(Boolean).map((i) => `<li>${escapeHtml(i)}</li>`).join('') ||
    '<li><em>Not specified</em></li>';

  const tags = (arr: string[]) =>
    arr.length
      ? arr.map((t) => escapeHtml(t)).join(', ')
      : '<em>Not specified</em>';

  const onboardingLabel: Record<OnboardingTrainingOption, string> = {
    immediate: 'Immediate (plug & play)',
    short_ramp: 'Short ramp-up (1–2 weeks)',
    moderate_ramp: 'Moderate ramp-up (~1 month)',
    full_training: 'Full training (extensive onboarding)',
  };
  const skillModeLabel =
    data.skillMatching === 'strict' ? 'Strict (exact stack)' : 'Flexible (similar skills OK)';
  return `
<h2>${escapeHtml(data.jobTitle || 'Role title')}</h2>
<p><strong>Department / team:</strong> ${escapeHtml(data.department || '—')}</p>
<p><strong>Work type:</strong> ${escapeHtml(data.workType)} · <strong>Employment:</strong> ${escapeHtml(data.employmentType)}</p>
<p><strong>Experience:</strong> ${escapeHtml(data.requiredExperienceYears || '—')} years · <strong>Compensation:</strong> ${escapeHtml(data.salaryMin || '—')} – ${escapeHtml(data.salaryMax || '—')} ${escapeHtml(data.salaryCurrency)}</p>
<p><strong>Opening:</strong> ${escapeHtml(data.openingDate || '—')} · <strong>Closing:</strong> ${escapeHtml(data.closingDate || '—')}</p>
<hr />
<p><strong>Skill matching:</strong> ${escapeHtml(skillModeLabel)} · <strong>Onboarding:</strong> ${escapeHtml(
    onboardingLabel[data.onboardingTraining],
  )}</p>
${data.skillMatching === 'strict'
      ? `<h3>Core skills (strict)</h3><p>${tags(data.mustHaveSkills)}</p><h3>Tools</h3><p>${tags(
        data.toolProficiencies,
      )}</p><h3>Soft skills</h3><p>${tags(data.softSkills)}</p>`
      : `<h3>Categorized skills (flexible)</h3>
${data.flexibleCategories.map(cat => cat.skills.length ? `<p><strong>${escapeHtml(cat.name)}:</strong> ${tags(cat.skills)}</p>` : '').filter(Boolean).join('\n')}`
    }
<h3>Evaluation weights (1–10)</h3>
<p>Technical: ${data.evalWeightTechnical} · Communication: ${data.evalWeightCommunication} · Cultural fit: ${data.evalWeightCulturalFit} · Domain: ${data.evalWeightDomain}</p>

<h3>Nice-to-haves</h3>
<ul>${bullets(data.niceToHaves.filter(Boolean))}</ul>
<h3>Disqualifiers</h3>
<ul>${bullets(data.disqualifiers.filter(Boolean))}</ul>
`.trim();
}

// --- UI bits ---

function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex flex-wrap rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] p-1',
        className,
      )}
      role="group"
    >
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={cn(
            'rounded px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
            value === opt
              ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)] shadow-sm'
              : 'text-[var(--color-muted)] hover:text-[var(--color-foreground)]',
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function Weight1to10Row({
  label,
  subtext,
  value,
  onChange,
}: {
  label: string;
  subtext: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const getRatingConfig = (n: number) => {
    if (n >= 8) return { label: 'STRONG', color: '#22c55e', bg: 'bg-[#22c55e]', ring: 'ring-[#22c55e]/20' };
    if (n >= 5) return { label: 'MEDIUM', color: '#eab308', bg: 'bg-[#eab308]', ring: 'ring-[#eab308]/20' };
    return { label: 'LOW', color: '#ef4444', bg: 'bg-[#ef4444]', ring: 'ring-[#ef4444]/20' };
  };
  const config = getRatingConfig(value);
  
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex-1">
        <h4 className="text-base font-semibold text-foreground">
          {label}
        </h4>
        <p className="mt-1 text-sm text-muted">
          {subtext}
        </p>
      </div>

      <div className="flex w-16 shrink-0 flex-col items-center justify-center">
        <span className="text-2xl font-bold" style={{ color: config.color }}>{value}</span>
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: config.color }}>{config.label}</span>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-muted">LOW</span>
        <div
          className="flex flex-wrap gap-1"
          role="group"
          aria-label={`${label} weight`}
        >
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
            const btnConfig = getRatingConfig(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-md text-sm font-semibold transition',
                  value === n
                    ? `${btnConfig.bg} text-white shadow-sm ring-4 ${btnConfig.ring}`
                    : 'bg-muted-surface text-foreground hover:bg-border',
                )}
              >
                {n}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-semibold text-muted">HIGH</span>
      </div>
    </div>
  );
}

function DynamicTextList({
  label,
  hint,
  values,
  onChange,
  addLabel,
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (next: string[]) => void;
  addLabel: string;
}) {
  const update = (i: number, v: string) => {
    const next = [...values];
    next[i] = v;
    onChange(next);
  };
  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      {hint ? <p className="text-xs text-[var(--color-muted)]">{hint}</p> : null}
      <ul className="space-y-2">
        {values.map((row, i) => (
          <li key={i} className="flex gap-2">
            <Input
              value={row}
              onChange={(e) => update(i, e.target.value)}
              placeholder="e.g. No startup experience"
              className="flex-1"
            />
            <button
              type="button"
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-2 text-muted hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              aria-label="Remove row"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
        onClick={() => onChange([...values, ''])}
      >
        <Plus className="h-4 w-4" />
        {addLabel}
      </button>
    </div>
  );
}

function RichTextEditor({
  html,
  onChange,
}: {
  html: string;
  onChange: (next: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.innerHTML !== html) el.innerHTML = html;
  }, [html]);

  const exec = (cmd: 'bold' | 'italic') => {
    ref.current?.focus();
    document.execCommand(cmd, false);
    if (ref.current) onChange(ref.current.innerHTML);
  };

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap gap-1 border-b border-[var(--color-border)] bg-[var(--color-background)] px-2 py-1.5">
        <button
          type="button"
          className="rounded px-2 py-1 text-sm font-bold text-foreground hover:bg-border"
          onClick={() => exec('bold')}
        >
          B
        </button>
        <button
          type="button"
          className="rounded px-2 py-1 text-sm italic text-foreground hover:bg-border"
          onClick={() => exec('italic')}
        >
          I
        </button>
      </div>
      <div
        ref={ref}
        className="min-h-[280px] max-h-[480px] overflow-y-auto px-4 py-3 text-sm leading-relaxed text-[var(--color-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] [&_h2]:text-base [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:text-sm [&_h3]:font-semibold [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5"
        contentEditable
        suppressContentEditableWarning
        onBlur={() => {
          if (ref.current) onChange(ref.current.innerHTML);
        }}
        onInput={() => {
          if (ref.current) onChange(ref.current.innerHTML);
        }}
      />
    </div>
  );
}

function StepHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Briefcase;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-8 flex items-start gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
        <Icon className="h-5 w-5" strokeWidth={2} />
      </div>
      <div>
        <h2 className="text-lg font-bold tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">{description}</p>
      </div>
    </div>
  );
}

// --- Main ---

export function CreateJob() {
  useDocumentTitle('Create job · Talent Bridge');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [data, setData] = useState<JobWizardForm>(INITIAL_FORM);
  const [generating, setGenerating] = useState(false);
  const [jdHtml, setJdHtml] = useState('');
  const [draftStrictSkill, setDraftStrictSkill] = useState('');
  const [draftFlexibleCategory, setDraftFlexibleCategory] = useState('');
  const [draftFlexibleSkills, setDraftFlexibleSkills] = useState<Record<number, string>>({});

  const mutation = useMutation({
    mutationFn: createJob,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate('/jobs');
    },
  });

  const generateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (generateTimerRef.current) clearTimeout(generateTimerRef.current);
    };
  }, []);

  const progressPct = step >= 8 ? 100 : Math.round(((step - 1) / 7) * 100);

  function runGenerateDraft() {
    const snapshot = data;
    setGenerating(true);
    setStep(8);
    if (generateTimerRef.current) clearTimeout(generateTimerRef.current);
    generateTimerRef.current = window.setTimeout(() => {
      generateTimerRef.current = null;
      // Replace with POST to your AI engine; payload: snapshot
      setJdHtml(buildDraftJdHtml(snapshot));
      setGenerating(false);
    }, 2200);
  }

  const set: Dispatch<SetStateAction<JobWizardForm>> = setData;

  const footer = (): ReactNode => {
    if (step === 8) {
      if (generating) return null;
      return (
        <div className="mt-8 space-y-4 border-t border-[var(--color-border)] pt-8">
          {mutation.isError ? (
            <QueryErrorState
              title="Could not publish job"
              error={mutation.error}
              onRetry={() => {
                mutation.reset();
                mutation.mutate(buildCreateJobPayload(data, jdHtml));
              }}
              retryLabel="Retry publish"
            />
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(7)}
            >
              Back to expectations
            </Button>
            <Button
              type="button"
              className="min-w-[200px]"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate(buildCreateJobPayload(data, jdHtml))
              }
            >
              {mutation.isPending ? 'Publishing…' : 'Finalize & publish'}
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border)] pt-8">
        <Button
          type="button"
          variant="outline"
          disabled={step <= 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          Previous
        </Button>
        <Button
          type="button"
          onClick={() => {
            if (step === 7) runGenerateDraft();
            else setStep((s) => Math.min(7, s + 1));
          }}
        >
          {step === 7 ? 'Generate job description' : 'Continue'}
        </Button>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted lg:hidden">
            Step {Math.min(step, 8)} of 8 · {STEPS[step - 1]?.label}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Create new job
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[var(--color-muted)]">
            Define the role, ideal candidate, and evaluation plan. Sara will draft
            a professional job description from your inputs.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
            Form completion {progressPct}%
          </span>
          <div className="h-2 w-48 overflow-hidden rounded-full bg-[var(--color-progress-track)]">
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-8 flex gap-8">
        <aside className="hidden w-64 shrink-0 lg:block">
          <nav className="sticky top-4 space-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-sm">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const active = step === s.n;
              const done = step > s.n;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.n === 8}
                  onClick={() => {
                    if (s.n !== 8) setStep(s.n);
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                    active &&
                    'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary)] ring-1 ring-[var(--color-primary)]/15',
                    !active && !done && 'text-muted hover:bg-muted-surface',
                    done && !active && 'text-muted',
                    s.n === 8 && 'cursor-default opacity-90',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold',
                      active
                        ? 'border-[var(--color-primary)] bg-surface text-[var(--color-primary)]'
                        : done
                          ? 'border-[var(--color-cta)] bg-[var(--color-cta-soft)] text-[var(--color-success)]'
                          : 'border-border bg-muted-surface text-muted',
                    )}
                  >
                    {done ? '✓' : s.n}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 opacity-80" />
                    <span className="truncate">{s.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-h-[480px] flex-1 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
          {step === 1 && (
            <>
              <StepHeader
                icon={Briefcase}
                title="Job Details"
                description="Title, org context, working arrangement, compensation, and posting dates."
              />
              <div className="grid gap-6 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Job title <span className="text-[var(--color-danger)]">*</span>
                  </label>
                  <Input
                    placeholder='e.g. "Senior Product Designer"'
                    value={data.jobTitle}
                    onChange={(e) => set((d) => ({ ...d, jobTitle: e.target.value }))}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Department / team
                  </label>
                  <Input
                    placeholder='e.g. "Design Systems"'
                    value={data.department}
                    onChange={(e) => set((d) => ({ ...d, department: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Work type
                  </label>
                  <SegmentedToggle<WorkType>
                    options={['Remote', 'Onsite', 'Hybrid']}
                    value={data.workType}
                    onChange={(workType) => set((d) => ({ ...d, workType }))}
                    className="w-full sm:w-auto"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Employment type
                  </label>
                  <div className="flex flex-wrap gap-1">
                    <SegmentedToggle<EmploymentType>
                      options={[
                        'Full-time',
                        'Part-time',
                        'Contract',
                        'Internship',
                      ]}
                      value={data.employmentType}
                      onChange={(employmentType) =>
                        set((d) => ({ ...d, employmentType }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Required experience (years)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={0.5}
                    placeholder="e.g. 5"
                    value={data.requiredExperienceYears}
                    onChange={(e) =>
                      set((d) => ({ ...d, requiredExperienceYears: e.target.value }))
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold text-foreground">
                    Salary range
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <Input
                        type="number"
                        min={0}
                        placeholder="Min"
                        value={data.salaryMin}
                        onChange={(e) =>
                          set((d) => ({ ...d, salaryMin: e.target.value }))
                        }
                        aria-label="Salary minimum"
                      />
                    </div>
                    <div>
                      <Input
                        type="number"
                        min={0}
                        placeholder="Max"
                        value={data.salaryMax}
                        onChange={(e) =>
                          set((d) => ({ ...d, salaryMax: e.target.value }))
                        }
                        aria-label="Salary maximum"
                      />
                    </div>
                    <div>
                      <Input
                        placeholder="Currency (e.g. INR, USD)"
                        value={data.salaryCurrency}
                        onChange={(e) =>
                          set((d) => ({
                            ...d,
                            salaryCurrency: e.target.value.toUpperCase(),
                          }))
                        }
                        maxLength={8}
                        aria-label="Salary currency"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Calendar className="h-3.5 w-3.5 text-muted" />
                    Opening date
                  </label>
                  <Input
                    type="date"
                    value={data.openingDate}
                    onChange={(e) =>
                      set((d) => ({ ...d, openingDate: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Calendar className="h-3.5 w-3.5 text-muted" />
                    Closing date
                  </label>
                  <Input
                    type="date"
                    value={data.closingDate}
                    onChange={(e) =>
                      set((d) => ({ ...d, closingDate: e.target.value }))
                    }
                  />
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <StepHeader
                icon={GraduationCap}
                title="Hiring Preferences"
                description="Define strictness and onboarding timeline for your ideal hire."
              />
              <div className="space-y-8">
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-foreground">
                    Skill matching strictness
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => set((d) => ({ ...d, skillMatching: 'strict' }))}
                      className={cn(
                        'rounded-2xl border-2 p-5 text-left transition',
                        data.skillMatching === 'strict'
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/30 ring-1 ring-[var(--color-primary)]/20'
                          : 'border-border bg-surface hover:border-muted',
                      )}
                    >
                      <Target
                        className={cn(
                          'h-8 w-8',
                          data.skillMatching === 'strict'
                            ? 'text-[var(--color-primary)]'
                            : 'text-muted',
                        )}
                        strokeWidth={1.8}
                      />
                      <p
                        className={cn(
                          'mt-3 text-base font-bold',
                          data.skillMatching === 'strict'
                            ? 'text-[var(--color-primary)]'
                            : 'text-foreground',
                        )}
                      >
                        Strict
                      </p>
                      <p className="mt-2 text-sm text-muted">
                        Exact skills required. For roles where candidates must hit the ground
                        running with the specific stack.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => set((d) => ({ ...d, skillMatching: 'flexible' }))}
                      className={cn(
                        'rounded-2xl border-2 p-5 text-left transition',
                        data.skillMatching === 'flexible'
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/30 ring-1 ring-[var(--color-primary)]/20'
                          : 'border-border bg-surface hover:border-muted',
                      )}
                    >
                      <Layers
                        className={cn(
                          'h-8 w-8',
                          data.skillMatching === 'flexible'
                            ? 'text-[var(--color-primary)]'
                            : 'text-muted',
                        )}
                        strokeWidth={1.8}
                      />
                      <p
                        className={cn(
                          'mt-3 text-base font-bold',
                          data.skillMatching === 'flexible'
                            ? 'text-[var(--color-primary)]'
                            : 'text-foreground',
                        )}
                      >
                        Flexible
                      </p>
                      <p className="mt-2 text-sm text-muted">
                        Similar skills accepted. Great for strong engineers who can adapt to
                        your stack.
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="mb-1 text-sm font-semibold text-foreground">
                    How much time will you provide before they take on real work?
                  </h3>
                  <p className="mb-3 text-xs text-muted">
                    Sets expectations for ramp and onboarding in the job record.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {ONBOARDING_OPTIONS.map((o) => {
                      const Icon = o.icon;
                      const selected = data.onboardingTraining === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() =>
                            set((d) => ({ ...d, onboardingTraining: o.id }))
                          }
                          className={cn(
                            'flex flex-col rounded-2xl border-2 p-4 text-left transition',
                            selected
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/25 ring-1 ring-[var(--color-primary)]/20'
                              : 'border-border bg-surface hover:border-muted',
                          )}
                        >
                          <Icon
                            className={cn(
                              'h-6 w-6',
                              selected
                                ? 'text-[var(--color-primary)]'
                                : 'text-muted',
                            )}
                            strokeWidth={1.8}
                          />
                          <p
                            className={cn(
                              'mt-2 text-sm font-bold',
                              selected
                                ? 'text-[var(--color-primary)]'
                                : 'text-foreground',
                            )}
                          >
                            {o.label}
                          </p>
                          <p className="mt-1 text-xs text-muted">{o.sub}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>


              </div>
            </>
          )}

          {step === 3 && (
            <>
              <StepHeader
                icon={Wrench}
                title="Required Skills"
                description="List the essential skills, tools, or technologies needed."
              />
              {data.skillMatching === 'strict' ? (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">
                      Required Skills &amp; Technologies
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      You selected <strong>Strict Match</strong>. Candidates who do not have these skills will be automatically filtered out.
                    </p>
                  </div>

                  <div>
                    <p className="mb-3 text-sm text-muted">Common skills — click to add:</p>
                    <div className="flex flex-wrap gap-2">
                      {['React', 'Node.js', 'Python', 'AWS'].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (!data.mustHaveSkills.includes(s)) {
                              set((d) => ({ ...d, mustHaveSkills: [...d.mustHaveSkills, s] }));
                            }
                          }}
                          className="rounded-md border border-border bg-muted-surface/50 px-3 py-1.5 text-sm text-foreground transition hover:bg-muted-surface"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Input
                      placeholder="Type a skill and press Add"
                      value={draftStrictSkill}
                      onChange={(e) => setDraftStrictSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = draftStrictSkill.trim();
                          if (val && !data.mustHaveSkills.includes(val)) {
                            set((d) => ({ ...d, mustHaveSkills: [...d.mustHaveSkills, val] }));
                            setDraftStrictSkill('');
                          }
                        }
                      }}
                      className="flex-1 bg-surface"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="border-[var(--color-primary)]/20 bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]/80"
                      onClick={() => {
                        const val = draftStrictSkill.trim();
                        if (val && !data.mustHaveSkills.includes(val)) {
                          set((d) => ({ ...d, mustHaveSkills: [...d.mustHaveSkills, val] }));
                          setDraftStrictSkill('');
                        }
                      }}
                    >
                      Add Skill
                    </Button>
                  </div>

                  <div className="min-h-[140px] rounded-[var(--radius-md)] border border-border bg-surface p-4">
                    <div className="flex flex-wrap gap-2">
                      {data.mustHaveSkills.map((s) => (
                        <span
                          key={s}
                          className="inline-flex items-center gap-1.5 rounded-md bg-muted-surface px-3 py-1.5 text-sm font-medium text-foreground"
                        >
                          {s}
                          <button
                            type="button"
                            className="text-muted hover:text-foreground"
                            onClick={() => set((d) => ({ ...d, mustHaveSkills: d.mustHaveSkills.filter((x) => x !== s) }))}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">
                      Skills by Category
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      You selected <strong>Flexible Match</strong>. Organize skills into categories. Candidates with equivalent skills in any category will receive a higher score.
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <Input
                      placeholder="e.g., Frontend, Cloud, Databases"
                      value={draftFlexibleCategory}
                      onChange={(e) => setDraftFlexibleCategory(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = draftFlexibleCategory.trim();
                          if (val && !data.flexibleCategories.find((c) => c.name === val)) {
                            set((d) => ({ ...d, flexibleCategories: [...d.flexibleCategories, { name: val, skills: [] }] }));
                            setDraftFlexibleCategory('');
                          }
                        }
                      }}
                      className="flex-1 bg-surface"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => {
                        const val = draftFlexibleCategory.trim();
                        if (val && !data.flexibleCategories.find((c) => c.name === val)) {
                          set((d) => ({ ...d, flexibleCategories: [...d.flexibleCategories, { name: val, skills: [] }] }));
                          setDraftFlexibleCategory('');
                        }
                      }}
                    >
                      Add Category
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {data.flexibleCategories.map((cat, i) => (
                      <div key={i} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-sm font-semibold text-foreground">{cat.name}</h4>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-danger)]/20 bg-[var(--color-danger)]/5 px-2.5 py-1 text-xs font-medium text-[var(--color-danger)] transition hover:bg-[var(--color-danger)]/10"
                            onClick={() => {
                              set((d) => ({
                                ...d,
                                flexibleCategories: d.flexibleCategories.filter((_, idx) => idx !== i),
                              }));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove Category
                          </button>
                        </div>
                        <div className="flex gap-3">
                          <Input
                            placeholder={`Add skill for ${cat.name}`}
                            value={draftFlexibleSkills[i] || ''}
                            onChange={(e) => setDraftFlexibleSkills((prev) => ({ ...prev, [i]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = (draftFlexibleSkills[i] || '').trim();
                                if (val && !cat.skills.includes(val)) {
                                  set((d) => {
                                    const next = [...d.flexibleCategories];
                                    next[i] = { ...next[i], skills: [...next[i].skills, val] };
                                    return { ...d, flexibleCategories: next };
                                  });
                                  setDraftFlexibleSkills((prev) => ({ ...prev, [i]: '' }));
                                }
                              }
                            }}
                            className="flex-1"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            className="border-[var(--color-primary)]/20 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/5"
                            onClick={() => {
                              const val = (draftFlexibleSkills[i] || '').trim();
                              if (val && !cat.skills.includes(val)) {
                                set((d) => {
                                  const next = [...d.flexibleCategories];
                                  next[i] = { ...next[i], skills: [...next[i].skills, val] };
                                  return { ...d, flexibleCategories: next };
                                });
                                setDraftFlexibleSkills((prev) => ({ ...prev, [i]: '' }));
                              }
                            }}
                          >
                            Add
                          </Button>
                        </div>
                        {cat.skills.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {cat.skills.map((s) => (
                              <span
                                key={s}
                                className="inline-flex items-center gap-1.5 rounded-md bg-muted-surface px-3 py-1.5 text-sm font-medium text-foreground"
                              >
                                {s}
                                <button
                                  type="button"
                                  className="text-muted hover:text-foreground"
                                  onClick={() => {
                                    set((d) => {
                                      const next = [...d.flexibleCategories];
                                      next[i] = { ...next[i], skills: next[i].skills.filter((x) => x !== s) };
                                      return { ...d, flexibleCategories: next };
                                    });
                                  }}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 4 && (() => {
            const overallScore = (data.evalWeightTechnical + data.evalWeightCommunication + data.evalWeightCulturalFit + data.evalWeightDomain) / 4;
            const overallColor = overallScore >= 7.5 ? '#22c55e' : overallScore >= 4.5 ? '#eab308' : '#ef4444';
            return (
            <>
              <div className="mb-8 flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <CheckSquare className="h-5 w-5" strokeWidth={2} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-foreground">
                      Scoring Criteria
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      Rate how important each area is for this role, from 1 (low priority) to 10 (critical).
                    </p>
                  </div>
                </div>
                <div 
                  className="flex flex-col items-center justify-center rounded-xl border-2 bg-surface px-5 py-2 shadow-sm transition-colors"
                  style={{ borderColor: overallColor }}
                >
                  <span className="text-2xl font-bold" style={{ color: overallColor }}>
                    {overallScore.toFixed(1)}
                  </span>
                  <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: overallColor }}>OVERALL</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
                <div className="space-y-0">
                  <Weight1to10Row
                    label="Technical Fit"
                    subtext="Skills, stack alignment, and technical depth"
                    value={data.evalWeightTechnical}
                    onChange={(n) => set((d) => ({ ...d, evalWeightTechnical: n }))}
                  />
                  <Weight1to10Row
                    label="Communication"
                    subtext="Clarity, articulation, and responsiveness"
                    value={data.evalWeightCommunication}
                    onChange={(n) =>
                      set((d) => ({ ...d, evalWeightCommunication: n }))
                    }
                  />
                  <Weight1to10Row
                    label="Culture Fit"
                    subtext="Values alignment and team compatibility"
                    value={data.evalWeightCulturalFit}
                    onChange={(n) =>
                      set((d) => ({ ...d, evalWeightCulturalFit: n }))
                    }
                  />
                  <Weight1to10Row
                    label="Growth Potential"
                    subtext="Learning agility and long-term trajectory"
                    value={data.evalWeightDomain}
                    onChange={(n) => set((d) => ({ ...d, evalWeightDomain: n }))}
                  />
                </div>
              </div>
            </>
            );
          })()}

          {step === 5 && (
            <>
              <StepHeader
                icon={AlertTriangle}
                title="Disqualifiers"
                description="Deal-breakers that automatically disqualify a profile."
              />
              <DynamicTextList
                label="Disqualifiers"
                hint='e.g. "List any conditions that would immediately disqualify a candidate. Examples: "Requires visa sponsorship", "Salary expectation above $120k".'
                values={data.disqualifiers}
                onChange={(disqualifiers) => set((d) => ({ ...d, disqualifiers }))}
                addLabel="Add disqualifier"
              />
            </>
          )}

          {step === 6 && (
            <>
              <StepHeader
                icon={Award}
                title="Bonus Qualifications"
                description="Bonus criteria that strengthen a candidacy but are not mandatory."
              />
              <DynamicTextList
                label="Nice-to-haves"
                values={data.niceToHaves}
                onChange={(niceToHaves) => set((d) => ({ ...d, niceToHaves }))}
                addLabel="Add nice-to-have"
              />
            </>
          )}

          {step === 8 && generating && (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-6 text-center">
              <Loader2 className="h-14 w-14 animate-spin text-[var(--color-primary)]" aria-hidden />
              <p className="max-w-md text-lg font-semibold text-foreground">
                Crafting your professional Job Description…
              </p>
              <p className="max-w-sm text-sm text-[var(--color-muted)]">
                We are assembling your role overview, skills, evaluation plan, and
                expectations into a single document.
              </p>
            </div>
          )}

          {step === 8 && !generating && (
            <>
              <StepHeader
                icon={FileText}
                title="Review and Edit"
                description="Fine-tune the generated JD. Use bold or italics where it helps readability."
              />
              <RichTextEditor html={jdHtml} onChange={setJdHtml} />
            </>
          )}

          {footer()}
        </main>
      </div>
    </div>
  );
}
