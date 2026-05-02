import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  Briefcase,
  ChevronDown,
  Clock,
  FileText,
  Headphones,
  Heart,
  Layers,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import type { CandidateProfileDetail, Stage2AgentResult, Stage2Output } from '@/modules/candidates/types';
import {
  resolveCopy,
  SAMPLE_AREAS_TO_PROBE,
  SAMPLE_CAREER,
  SAMPLE_COMMUNICATION,
  SAMPLE_CONSISTENCY,
  SAMPLE_CONTACT,
  SAMPLE_FLAGS,
  SAMPLE_RISK_POINTS,
  SAMPLE_SKILLS,
  SAMPLE_SUMMARY,
  SAMPLE_TOPIC_DEPTH,
  SAMPLE_YEARS_LABEL,
} from '@/modules/candidates/utils/profileDisplaySamples';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { FilterSelect } from '@/shared/ui/FilterSelect';
import { updateApplicationStatus } from '@/modules/candidates/services/candidateService';
import { cn } from '@/shared/utils/cn';

function formatRoleFit(fit: string | undefined): string {
  if (!fit) return 'Pending';
  const f = fit.toLowerCase();
  if (f.includes('exact')) return 'Ideal Match';
  if (f.includes('adjacent')) return 'Good Match';
  if (f.includes('stretch')) return 'Stretch Opportunity';
  if (f.includes('poor')) return 'Low Alignment';
  return fit.replace(/_/g, ' ');
}

type CandidateProfileViewProps = {
  profile: CandidateProfileDetail;
  backTo: { to: string; label: string };
};

function ScoreRing({ value, size = 48 }: { value: number; size?: number }) {
  const radius = size * 0.4;
  const stroke = size * 0.08;
  const normalizedValue = Math.max(0, Math.min(100, value));
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (normalizedValue / 100) * circumference;
  
  const color = normalizedValue >= 90 
    ? '#10b981' // Success
    : normalizedValue >= 51 
      ? '#f59e0b' // Warning/Amber
      : '#ef4444'; // Danger

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg height={size} width={size} className="-rotate-90">
        <circle
          className="text-muted/10"
          stroke="currentColor"
          fill="transparent"
          strokeWidth={stroke}
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          stroke={color}
          fill="transparent"
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          style={{ strokeDashoffset: offset, transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}
          strokeLinecap="round"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      <span className="absolute text-[10px] font-bold text-foreground">
        {Math.round(value)}%
      </span>
    </div>
  );
}

function decisionBadge(decision: CandidateProfileDetail['evaluation']['decision']) {
  if (decision === 'strong_hire') {
    return <Badge variant="success">Strong Hire</Badge>;
  }
  if (decision === 'review') {
    return <Badge variant="warning">Review</Badge>;
  }
  return <Badge variant="muted">Pass</Badge>;
}

const PIPELINE_ACTION_OPTIONS: {
  value: 'interview' | 'reject';
  label: string;
  description: string;
  icon: LucideIcon;
  iconWrapClass: string;
}[] = [
  {
    value: 'interview',
    label: 'Add to interview',
    description: 'Move to the interview stage in the pipeline.',
    icon: Video,
    iconWrapClass:
      'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  },
  {
    value: 'reject',
    label: 'Reject',
    description: 'End this application for the role.',
    icon: XCircle,
    iconWrapClass: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
  },
];

function RecruiterPipelineStatusMenu({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = useCallback(() => setOpen(false), []);
  const selected = PIPELINE_ACTION_OPTIONS.find((o) => o.value === value);
  const TriggerIcon = selected?.icon;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        close();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  return (
    <div ref={containerRef} className="relative w-full min-w-0 sm:min-w-[17rem]">
      <div className="flex gap-1.5">
        <button
          type="button"
          id="recruiter-pipeline-status"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((p) => !p)}
          className={cn(
            'inline-flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-[var(--color-input-bg)] px-3 py-2.5 text-left text-sm font-medium text-foreground shadow-sm transition-shadow',
            'hover:border-foreground/10 hover:shadow',
            'focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-2 focus:ring-offset-background',
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            {selected && TriggerIcon ? (
              <>
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                    selected.iconWrapClass,
                  )}
                  aria-hidden
                >
                  <TriggerIcon className="h-4 w-4" strokeWidth={2} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{selected.label}</span>
                </span>
              </>
            ) : (
              <span className="pl-0.5 text-[var(--color-muted)]">
                Choose a pipeline action…
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-[var(--color-muted)] transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden
          />
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="shrink-0 rounded-lg border border-border bg-surface p-2.5 text-[var(--color-muted)] transition-colors hover:border-foreground/15 hover:bg-muted-surface/50 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-2 focus:ring-offset-background"
            title="Clear selection"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        ) : null}
      </div>

      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute right-0 z-20 mt-1.5 w-full min-w-full overflow-hidden rounded-xl border border-border bg-surface py-1.5 text-left shadow-lg ring-1 ring-black/5"
        >
          {PIPELINE_ACTION_OPTIONS.map((opt) => {
            const isActive = value === opt.value;
            const Icon = opt.icon;
            return (
              <li key={opt.value} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full gap-3 px-3 py-2.5 text-left text-sm transition-colors',
                    isActive
                      ? 'bg-[var(--color-primary)]/8 text-foreground'
                      : 'text-foreground hover:bg-muted-surface/80',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      opt.iconWrapClass,
                    )}
                    aria-hidden
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">
                      {opt.label}
                    </span>
                    <span
                      className="mt-0.5 block text-xs font-normal text-[var(--color-muted)]"
                    >
                      {opt.description}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function formatSubmitted(iso: string) {
  if (iso === 'Ã¢â‚¬â€' || !iso) return 'Ã¢â‚¬â€';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}


function DataOrSample({
  value,
  sample,
  className = '',
}: {
  value: string | undefined | null;
  sample: string;
  className?: string;
}) {
  const { text, isPlaceholder } = resolveCopy(value, sample);
  return (
    <span
      className={`${className} ${
        isPlaceholder
          ? 'rounded-md border border-dashed border-amber-200 bg-amber-50/60 px-1.5 py-0.5 italic text-foreground'
          : ''
      }`}
    >
      {text}
    </span>
  );
}

function ProseOrSample({
  value,
  sample,
  className = '',
}: {
  value: string | undefined | null;
  sample: string;
  className?: string;
}) {
  const { text, isPlaceholder } = resolveCopy(value, sample);
  return (
    <p
      className={`${className} ${
        isPlaceholder
          ? 'border-l-2 border-dashed border-amber-200 bg-amber-50/40 py-1 pl-3 text-foreground italic'
          : ''
      }`}
    >
      {text}
      {isPlaceholder ? (
        <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-amber-800 not-italic">
          Preview
        </span>
      ) : null}
    </p>
  );
}


type ApplicationRecruiterProfileProps = {
  profile: CandidateProfileDetail;
  backTo: { to: string; label: string };
};

function difficultyBadgeClass(d: string) {
  if (d.toLowerCase() === 'advanced') return 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300';
  if (d.toLowerCase() === 'intermediate') return 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
  return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
}

function scoreBorderClass(score: number) {
  if (score >= 90) return 'border-[var(--color-success)]';
  if (score >= 51) return 'border-amber-500';
  return 'border-[var(--color-danger)]';
}

function proficiencyBadgeClass(p: string) {
  if (p.toLowerCase() === 'advanced') return 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]';
  if (p.toLowerCase() === 'intermediate') return 'bg-amber-100 text-amber-700';
  return 'bg-muted-surface text-muted';
}

function formatCtc(n: number | undefined): string {
  if (n == null) return '—';
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)} LPA`;
  return `₹${n.toLocaleString()}`;
}

/**
 * Top: at-a-glance (identity + key numbers + 1-line verdict).
 * Below: full report — combined_report extras, all agents, structured narrative.
 */
function CoreSkillAnalysisTable({ data }: { data: NonNullable<Stage2Output['coreSkillAnalysis']> }) {
  if (!data || data.length === 0) return null;
  return (
    <Card className="rounded-2xl border border-border p-5 shadow-sm">
      <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">Core Skill Analysis</p>
      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-muted-surface border-b border-border">
              <th className="px-4 py-3 font-bold text-foreground">Skill</th>
              <th className="px-4 py-3 font-bold text-foreground">Status</th>
              <th className="px-4 py-3 font-bold text-foreground">Proficiency</th>
              <th className="px-4 py-3 font-bold text-foreground">Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-white">
            {data.map((s, idx) => (
              <tr key={idx} className="hover:bg-muted-surface/30">
                <td className="px-4 py-3 font-semibold text-foreground">{s.skill}</td>
                <td className="px-4 py-3 capitalize">
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold",
                    (s.status === 'met' || s.status === 'present') ? 'bg-emerald-100 text-emerald-700' : 
                    (s.status === 'not_met' || s.status === 'missing') ? 'bg-red-100 text-red-700' : 
                    'bg-amber-100 text-amber-700'
                  )}>
                    {s.status.replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="px-4 py-3 capitalize font-medium">{s.proficiency}</td>
                <td className="px-4 py-3 text-muted leading-relaxed max-w-xs">{s.remarks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ApplicationRecruiterProfile({ profile, backTo }: ApplicationRecruiterProfileProps) {
  const ev = profile.evaluation;
  const ctx = profile.applicationContext!;
  const reportIsPreview = !ctx.stage1Description && !ctx.stage1Summary;

  const aiOverall = ev.overallScore || ctx.stage1Score || 0;
  type AppProfileTab = 'overview' | 'evaluation' | 'background' | 'interview';
  const [activeTab, setActiveTab] = useState<AppProfileTab>('overview');
  const [recruiterPipelineChoice, setRecruiterPipelineChoice] = useState('');

  const displayRole = (ctx.currentRole || profile.headline || '').trim() || 'Ã¢â‚¬â€';
  const pipelineLabels = ['Applied', 'AI Screen', 'Shortlisted', 'Interview'];
  const activePipelineStep = Math.min(pipelineLabels.length, Math.max(1, ctx.stage > 0 ? ctx.stage : 1));
  const tabLabels: AppProfileTab[] = ['overview', 'evaluation', 'background', 'interview'];

  const allSkills = ctx.applicationSkills ?? [];
  const primarySkills = ctx.stage1Skills?.primary ?? [];
  const secondarySkills = ctx.stage1Skills?.secondary ?? [];

  return (
    <div className="mx-auto max-w-[1360px] pb-8">
      <Link
        to={backTo.to}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {backTo.label}
      </Link>

      {reportIsPreview ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 shadow-sm" role="status">
          Stage 1 screening is complete. AI evaluation report (stage 2) is pending.
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Ã¢â€â‚¬Ã¢â€â‚¬ Sidebar Ã¢â€â‚¬Ã¢â€â‚¬ */}
        <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
          {/* Identity card */}
          <Card className="rounded-2xl border border-border p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-[0.15em] text-[var(--color-success)]">
              {ev.decision === 'strong_hire' ? 'Strong match' : 'Candidate profile'}
            </p>
            <h1 className="mt-1 text-heading-card text-foreground">{profile.fullName}</h1>
            <p className="text-body-sm text-muted">{displayRole}</p>

            <div className="mt-3 rounded-lg border border-[var(--color-success)]/20 bg-[var(--color-success-soft)] px-2.5 py-1.5">
              <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[var(--color-success)]">Sara recommends</p>
              <p className="text-xs font-bold text-[var(--color-success)]">
                {ev.decision === 'strong_hire' ? 'Strong Hire' : ev.decision === 'review' ? 'Review' : 'Pass'}
              </p>
            </div>

            <ul className="mt-4 space-y-2.5 text-sm text-foreground">
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted" />
                <span>Applied {formatSubmitted(ctx.submittedAt)}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted" />
                <span className="break-all">{profile.email || '—'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted" />
                <span>{profile.phone || '—'}</span>
              </li>
              {ctx.currentCity ? (
                <li className="flex items-center gap-2">
                  <span className="h-4 w-4 shrink-0 text-muted text-xs">📍</span>
                  <span>{ctx.currentCity}{ctx.relocationStatus ? ` · ${ctx.relocationStatus}` : ''}</span>
                </li>
              ) : null}
            </ul>

            {/* Links */}
            {(ctx.linkedinUrl || ctx.portfolioUrl || ctx.githubUrl) ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {ctx.linkedinUrl ? (
                  <a href={ctx.linkedinUrl} target="_blank" rel="noopener noreferrer"
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted-surface">
                    LinkedIn ↗
                  </a>
                ) : null}
                {ctx.githubUrl ? (
                  <a href={ctx.githubUrl} target="_blank" rel="noopener noreferrer"
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted-surface">
                    GitHub ↗
                  </a>
                ) : null}
                {ctx.portfolioUrl ? (
                  <a href={ctx.portfolioUrl} target="_blank" rel="noopener noreferrer"
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted-surface">
                    Portfolio ↗
                  </a>
                ) : null}
              </div>
            ) : null}

            {/* Application meta */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted-surface/40 p-3 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Notice period</p>
                <p className="mt-0.5 font-semibold text-foreground">{ctx.noticePeriod || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Expected CTC</p>
                <p className="mt-0.5 font-semibold text-foreground">{formatCtc(ctx.expectedCtc)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Current CTC</p>
                <p className="mt-0.5 font-semibold text-foreground">{formatCtc(ctx.currentCtc)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Experience</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {ctx.yearsOfExperience ? `${ctx.yearsOfExperience} yrs` : '—'}
                </p>
              </div>
            </div>

            <div className="mt-3 border-t border-border pt-3 text-xs text-muted">
              <p>Status: <span className="font-semibold capitalize text-foreground">{ctx.status.replace(/_/g, ' ')}</span></p>
              {ctx.workAuthStatus !== undefined ? (
                <p className="mt-1">Work auth: <span className="font-semibold text-foreground">{ctx.workAuthStatus ? 'Authorised' : 'Needs sponsorship'}</span></p>
              ) : null}
            </div>
          </Card>




        </aside>

        {/* Ã¢â€â‚¬Ã¢â€â‚¬ Main content Ã¢â€â‚¬Ã¢â€â‚¬ */}
        <section className="space-y-4 lg:col-span-8 xl:col-span-9">
          {/* Score row */}
          <Card className="relative z-30 rounded-2xl border border-border p-4 shadow-sm !overflow-visible">
            <div className="grid gap-3 md:grid-cols-3 !overflow-visible">
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted">Overall score</p>
                <div className="mt-1 flex items-center gap-3">
                  <ScoreRing value={aiOverall} size={48} />
                  <p className="text-2xl font-bold text-foreground">{Math.round(aiOverall)}%</p>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted">Role Fit</p>
                <p className="mt-1 text-xl font-bold text-foreground capitalize">
                  {formatRoleFit(ctx.stage2Output?.roleFit)}
                </p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div className={cn(
                    "h-full rounded-full transition-all duration-700",
                    (ctx.stage2Output?.roleFit?.includes('exact') || ctx.stage2Output?.roleFit?.includes('strong')) ? 'w-full bg-[var(--color-success)]' : 
                    (ctx.stage2Output?.roleFit?.includes('adjacent') || ctx.stage2Output?.roleFit?.includes('good')) ? 'w-[75%] bg-emerald-500/80' : 
                    ctx.stage2Output?.roleFit?.includes('stretch') ? 'w-[45%] bg-amber-500' : 
                    'w-[20%] bg-[var(--color-danger)]'
                  )} />
                </div>
              </div>
              <div className="relative z-40 rounded-xl border border-border bg-surface p-3 !overflow-visible">
                <p className="text-[11px] font-black uppercase tracking-[0.15em] text-muted mb-2">Application Status</p>
                <FilterSelect
                  value={ctx.status}
                  onChange={async (newStatus) => {
                    try {
                      await updateApplicationStatus(ctx.applicationId, newStatus);
                      window.location.reload();
                    } catch (err) {
                      console.error('Failed to update status:', err);
                      alert('Failed to update status. Please try again.');
                    }
                  }}
                  options={[
                    { value: 'shortlisted', label: 'Shortlisted' },
                    { value: 'rejected', label: 'Rejected' },
                    { value: 'next_stage', label: 'Next Stage' },
                    { value: 'selected', label: 'Selected' },
                    { value: 'screening_failed', label: 'Screening Failed' },
                    { value: 'processing_failed', label: 'Processing Failed' },
                  ]}
                  placeholder="Select status"
                  icon={<Clock className="h-4 w-4 shrink-0 text-muted" />}
                  aria-label="Change candidate status"
                  className="w-full"
                />
              </div>
            </div>
          </Card>

          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-1.5">
            {tabLabels.map((tab) => (
              <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors',
                  activeTab === tab ? 'bg-[#0b1220] text-white' : 'text-muted hover:bg-muted-surface hover:text-foreground',
                )}>
                {tab === 'interview' ? `Q&A (${ctx.questionsAndAnswers?.length ?? 0})` : tab}
              </button>
            ))}
          </div>

          {activeTab === 'overview' ? (
            <div className="space-y-4">
              {/* Gate Rejection Alert */}
              {ctx.stage2Output?.gateRejection?.rejectedAtGate ? (
                <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 text-red-950 shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-base">🚫</span>
                    <h3 className="font-bold">Initial Screening Gate Rejected</h3>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed opacity-90">
                    {ctx.stage2Output.gateRejection.reasonDetail ||
                      'Candidate was declined because they did not satisfy minimum evaluation guidelines.'}
                  </p>
                </div>
              ) : null}




              {/* Career Insights */}
              {ctx.stage2Output?.careerProgression ? (
                <Card className="rounded-2xl border border-border p-4 shadow-sm bg-surface/50">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted mb-2">Career Insights</p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Summary</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{ctx.stage2Output.careerProgression.summary}</p>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted">Relevant Exp:</span>
                        <span className="font-bold text-foreground">{ctx.stage2Output.careerProgression.relevantYears} / {ctx.stage2Output.careerProgression.totalYears} yrs</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted">Trajectory Risk:</span>
                        <span className={cn("font-bold capitalize", ctx.stage2Output.careerProgression.trajectoryRisk === 'low' ? 'text-[var(--color-success)]' : 'text-amber-600')}>
                          {ctx.stage2Output.careerProgression.trajectoryRisk}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted">Seniority Match:</span>
                        <span className="font-bold text-foreground capitalize">{ctx.stage2Output.careerProgression.seniorityMatch}</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ) : null}



              <Card className="rounded-2xl border border-border p-5 shadow-sm">
                <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">AI Verdict</p>
                <h2 className={cn(
                  "mt-1 text-2xl font-extrabold capitalize",
                  (() => {
                    const d = (ctx.stage2Output?.decision || ev.decision || '').toLowerCase();
                    if (d.includes('hire') || d.includes('strong match') || d.includes('ideal')) return 'text-[var(--color-success)]';
                    if (d.includes('review') || d.includes('potential') || d.includes('adjacent')) return 'text-amber-600';
                    if (d.includes('reject') || d.includes('decline') || d.includes('poor') || d.includes('low')) return 'text-[var(--color-danger)]';
                    return 'text-foreground';
                  })()
                )}>
                  {ctx.stage2Output?.decision 
                    ? ctx.stage2Output.decision.replace(/_/g, ' ')
                    : ctx.stage2Output?.gateRejection?.rejectedAtGate 
                      ? 'Declined (Gate)' 
                      : ev.decision === 'strong_hire' 
                        ? 'Strong Hire' 
                        : ev.decision === 'review' 
                          ? 'Review Candidate' 
                          : 'Pass'}
                </h2>
                {ctx.stage2Output?.summary ? (
                  <p className="mt-3 text-sm leading-relaxed text-foreground">{ctx.stage2Output.summary}</p>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-foreground">{ev.skillAssessment}</p>
                )}
              </Card>

              {/* Core Strengths & Areas to Probe */}
              {(ctx.stage2Output?.strengths || ctx.stage2Output?.focusAreas) ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {ctx.stage2Output?.strengths ? (
                    <Card className="rounded-2xl border border-border p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-[0.15em] text-[var(--color-success)]">
                        Core Strengths
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-foreground">
                        {ctx.stage2Output.strengths.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-success)]" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}

                  {ctx.stage2Output?.focusAreas ? (
                    <Card className="rounded-2xl border border-border p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-[0.15em] text-amber-600">
                        Areas to Probe
                      </p>
                      <ul className="mt-3 space-y-3 text-sm text-foreground">
                        {ctx.stage2Output.focusAreas.map((f, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                            <div>
                              <span className="font-semibold block">{f.area}</span>
                              {f.reason ? <span className="text-[10px] text-muted block mt-0.5 leading-tight">{f.reason}</span> : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}
                </div>
              ) : null}



              {/* Core Skill Analysis */}
              {ctx.stage2Output?.coreSkillAnalysis ? (
                <CoreSkillAnalysisTable data={ctx.stage2Output.coreSkillAnalysis} />
              ) : null}

              {/* Interview Guidance */}
              {(ctx.stage2Output?.focusAreas || ctx.stage2Output?.suggestedQuestions) ? (
                <Card className="rounded-2xl border border-border p-5 shadow-sm bg-[#fafafa]/50">
                  <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">Interview Round Guidance</p>
                  


                  {ctx.stage2Output?.suggestedQuestions && ctx.stage2Output.suggestedQuestions.length > 0 ? (
                    <div className="mt-4 border-t border-dashed border-border pt-3">
                      <p className="text-xs font-bold text-foreground">Suggested Interview Questions</p>
                      <ul className="mt-3 space-y-3.5 text-sm text-foreground">
                        {ctx.stage2Output.suggestedQuestions.map((q, idx) => (
                          <li key={idx} className="flex items-start gap-2 italic leading-relaxed text-slate-700">
                            <span className="text-muted not-italic font-bold">Q{idx + 1}:</span>
                            <div className="flex-1 not-italic">
                              {q.purpose ? <span className="block text-[10px] font-bold text-[var(--color-primary)] uppercase tracking-wider mb-0.5">{q.purpose}</span> : null}
                              <span className="italic">"{q.question}"</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {ctx.stage2Output?.riskValidationQuestions && ctx.stage2Output.riskValidationQuestions.length > 0 ? (
                    <div className="mt-4 border-t border-dashed border-border pt-3">
                      <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
                        <AlertTriangle className="h-3 w-3" /> Risk Validation Questions
                      </p>
                      <ul className="mt-3 space-y-3 text-sm text-foreground">
                        {ctx.stage2Output.riskValidationQuestions.map((q, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-muted font-bold">Q{idx + 1}:</span>
                            <div className="flex-1">
                              {q.related_risk ? <span className="block text-[10px] font-bold text-red-500 uppercase tracking-wider mb-0.5">Relates to: {q.related_risk}</span> : null}
                              <span className="italic">"{q.question}"</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </Card>
              ) : null}

              {/* Stage 2 — Agent results */}
              {ctx.stage2Output && ctx.stage2Output.agentResults.length > 0 ? (
                <Card className="rounded-2xl border border-border p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">Detailed Evaluation Metrics</p>
                    <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                      Overall Score: {Math.round(ctx.stage2Output.overallScore / 10 * 10) / 10}/10
                    </span>
                  </div>

                  <div className="mt-6 grid gap-x-12 gap-y-6 md:grid-cols-2">
                    {ctx.stage2Output.agentResults.map((agent: Stage2AgentResult) => {
                      const pct = Math.round((agent.score / Math.max(agent.maxScore, 1)) * 100);
                      const tone = pct >= 90 ? 'text-[var(--color-success)]' : pct >= 51 ? 'text-amber-600' : 'text-[var(--color-danger)]';
                      
                      const Icon = agent.agentName.toLowerCase().includes('technical') || agent.agentName.toLowerCase().includes('skill') ? Brain :
                                   agent.agentName.toLowerCase().includes('experience') ? Briefcase :
                                   agent.agentName.toLowerCase().includes('communication') ? MessageCircle :
                                   agent.agentName.toLowerCase().includes('culture') ? Heart :
                                   agent.agentName.toLowerCase().includes('role') || agent.agentName.toLowerCase().includes('stack') ? Layers :
                                   Sparkles;

                      return (
                        <div key={agent.id || agent.agentName} className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface border border-border shadow-sm">
                            <Icon className="h-4 w-4 text-muted" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="font-bold text-foreground capitalize tracking-tight">{agent.agentName}</span>
                              <span className={cn('font-bold tabular-nums', tone)}>
                                {Math.round(agent.score * 10) / 10}
                              </span>
                            </div>
                            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/10">
                              <div 
                                className={cn(
                                  "h-full rounded-full transition-all duration-1000 ease-out",
                                  pct >= 90 ? 'bg-[var(--color-success)]' : pct >= 51 ? 'bg-amber-500' : 'bg-[var(--color-danger)]'
                                )} 
                                style={{ width: `${pct}%` }} 
                              />
                            </div>
                            {agent.details ? (
                              <p className="mt-1.5 text-[10px] leading-normal text-muted line-clamp-2" title={agent.details}>
                                {agent.details}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ) : ctx.stage2Output === null ? (
                <Card className="rounded-2xl border border-dashed border-border p-4 shadow-sm">
                  <p className="text-xs font-semibold text-muted">⏳ Stage 2 AI evaluation in progress — agent scores will appear here once complete.</p>
                </Card>
              ) : null}
              {/*
                  <p className="text-xs font-semibold text-muted">â³ Stage 2 AI evaluation in progress â€” agent scores will appear here once complete.</p>
                </Card>
              ) : null} */}



              {/* Artifacts */}
              <Card className="rounded-2xl border border-border p-4 shadow-sm">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Artifacts</p>
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  <a href={ctx.resumeUrl || '#'} target={ctx.resumeUrl ? '_blank' : undefined} rel={ctx.resumeUrl ? 'noopener noreferrer' : undefined}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:bg-muted-surface">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">Resume</span>
                      <span className="text-xs text-muted">{ctx.resumeUrl ? 'Open PDF' : 'Not uploaded'}</span>
                    </span>
                  </a>
                  <a href={ctx.audioUrl || '#'} target={ctx.audioUrl ? '_blank' : undefined} rel={ctx.audioUrl ? 'noopener noreferrer' : undefined}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:bg-muted-surface">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                      <Headphones className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">Voice round</span>
                      <span className="text-xs text-muted">{ctx.audioUrl ? 'Play recording' : 'Not uploaded'}</span>
                    </span>
                  </a>
                </div>
              </Card>

              {/* Talent Gaps & Concerns Row (Moved to bottom) */}
              {(ctx.stage2Output?.missingSkills || ctx.stage2Output?.concerns) ? (
                <div className="grid gap-4 md:grid-cols-2 mt-4">
                  {ctx.stage2Output?.missingSkills && ctx.stage2Output.missingSkills.length > 0 ? (
                    <Card className="rounded-2xl border-l-4 border-l-[var(--color-danger)] border-y border-r border-border p-4 shadow-sm bg-[var(--color-danger-soft)]/30">
                      <p className="text-xs font-black uppercase tracking-[0.15em] text-[var(--color-danger)] flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" /> Skill Gaps
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-foreground">
                        {ctx.stage2Output.missingSkills.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-danger)]" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}

                  {ctx.stage2Output?.concerns && ctx.stage2Output.concerns.length > 0 ? (
                    <Card className="rounded-2xl border-l-4 border-l-red-600 border-y border-r border-red-100 bg-red-50/40 p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-[0.15em] text-red-600 flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5" /> Risk Factors
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-foreground">
                        {ctx.stage2Output.concerns.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                            <span className="font-medium">{c}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Ã¢â€â‚¬Ã¢â€â‚¬ Tab: Evaluation Ã¢â€â‚¬Ã¢â€â‚¬ */}
          {activeTab === 'evaluation' ? (
            <div className="space-y-4">
              {/* Primary skills from stage1 */}
              {primarySkills.length > 0 ? (
                <Card className="rounded-2xl border border-border p-5 shadow-sm">
                  <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">Primary skills (extracted from resume)</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {primarySkills.map((s) => (
                      <span key={s} className="rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">{s}</span>
                    ))}
                  </div>
                  {secondarySkills.length > 0 ? (
                    <>
                      <p className="mt-4 text-xs font-black uppercase tracking-[0.15em] text-muted">Secondary skills</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {secondarySkills.map((s) => (
                          <span key={s} className="rounded-full bg-muted-surface px-3 py-1 text-xs font-medium text-muted">{s}</span>
                        ))}
                      </div>
                    </>
                  ) : null}
                </Card>
              ) : null}

              {/* Core Skill Analysis (Detailed) */}
              {ctx.stage2Output?.coreSkillAnalysis ? (
                <CoreSkillAnalysisTable data={ctx.stage2Output.coreSkillAnalysis} />
              ) : null}

              {/* Achievements */}
              {ctx.achievements && ctx.achievements.length > 0 ? (
                <Card className="rounded-2xl border border-border p-5 shadow-sm">
                  <p className="text-xs font-black uppercase tracking-[0.15em] text-muted">Achievements</p>
                  <ul className="mt-3 space-y-2">
                    {ctx.achievements.map((a) => (
                      <li key={a} className="flex items-start gap-2 text-sm text-foreground">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-success)]" />
                        {a}
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}

              {/* Languages & Coursework */}
              {((ctx.languages?.length ?? 0) > 0 || (ctx.coursework?.length ?? 0) > 0) ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {ctx.languages && ctx.languages.length > 0 ? (
                    <Card className="rounded-2xl border border-border p-4 shadow-sm">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Languages</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ctx.languages.map((l) => (
                          <span key={l} className="rounded-full bg-muted-surface px-3 py-1 text-xs font-medium text-foreground">{l}</span>
                        ))}
                      </div>
                    </Card>
                  ) : null}
                  {ctx.coursework && ctx.coursework.length > 0 ? (
                    <Card className="rounded-2xl border border-border p-4 shadow-sm">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Relevant coursework</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ctx.coursework.map((c) => (
                          <span key={c} className="rounded-full bg-muted-surface px-3 py-1 text-xs font-medium text-foreground">{c}</span>
                        ))}
                      </div>
                    </Card>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Tab: Background */}
          {activeTab === 'background' ? (
            <div className="space-y-6">
              {/* Experience Timeline */}
              {ctx.experience && ctx.experience.length > 0 ? (
                <Card className="rounded-2xl border border-border p-6 shadow-sm bg-surface">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted mb-6">Professional Timeline</p>
                  <div className="relative space-y-8 before:absolute before:left-[11px] before:top-2 before:h-[calc(100%-16px)] before:w-0.5 before:bg-border">
                    {ctx.experience.map((exp, i) => (
                      <div key={i} className="relative pl-10">
                        <div className="absolute left-0 top-1.5 h-[24px] w-[24px] rounded-full border-4 border-white bg-[var(--color-primary)] shadow-sm z-10" />
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <h3 className="text-base font-bold text-foreground leading-tight">{exp.title}</h3>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted bg-muted-surface px-2 py-0.5 rounded-md border border-border">
                            {exp.start} — {exp.end}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[var(--color-primary)]">{exp.company}</p>
                        {exp.highlights.length > 0 ? (
                          <div className="mt-3 rounded-xl bg-muted-surface/40 p-3 border border-border/50">
                            <ul className="space-y-2">
                              {exp.highlights.map((h, j) => (
                                <li key={j} className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80">
                                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted" />
                                  {h}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </Card>
              ) : null}

              <div className="grid gap-6 md:grid-cols-2">
                {/* Education */}
                {ctx.education && ctx.education.length > 0 ? (
                  <Card className="rounded-2xl border border-border p-6 shadow-sm bg-surface">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted mb-4">Education</p>
                    <div className="space-y-4">
                      {ctx.education.map((edu, i) => (
                        <div key={i} className="group relative flex gap-4 rounded-xl border border-border bg-muted-surface/20 p-4 transition-all hover:bg-white hover:shadow-md hover:border-[var(--color-primary)]/20">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-border group-hover:border-[var(--color-primary)]/30">
                            <span className="text-lg">🎓</span>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">{edu.degree}</p>
                            <p className="text-xs font-medium text-muted mt-0.5">{edu.institution}</p>
                            {edu.year ? <p className="mt-2 inline-block rounded-md bg-muted-surface px-2 py-0.5 text-[10px] font-bold text-muted border border-border">{edu.year}</p> : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                ) : null}

                {/* Projects */}
                {ctx.projects && ctx.projects.length > 0 ? (
                  <Card className="rounded-2xl border border-border p-6 shadow-sm bg-surface">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted mb-4">Featured Projects</p>
                    <div className="space-y-4">
                      {ctx.projects.map((proj, i) => (
                        <div key={i} className="group flex flex-col gap-2 rounded-xl border border-border bg-muted-surface/20 p-4 transition-all hover:bg-white hover:shadow-md hover:border-[var(--color-primary)]/20">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-bold text-foreground">{proj.name}</p>
                            <span className="text-xs">🚀</span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted line-clamp-3">{proj.description}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Tab: Interview Q&A */}
          {activeTab === 'interview' ? (
            <div className="space-y-4">
              {ctx.questionsAndAnswers && ctx.questionsAndAnswers.length > 0 ? (
                ctx.questionsAndAnswers.map((qa, i) => (
                  <Card key={qa.qid || i} className="rounded-2xl border border-border p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-bold text-foreground">{qa.question}</p>
                      <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide', difficultyBadgeClass(qa.difficulty))}>
                        {qa.difficulty}
                      </span>
                    </div>
                    <div className="mt-3 rounded-xl border border-border bg-muted-surface/50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Candidate answered</p>
                      <p className="mt-1 text-sm leading-relaxed text-foreground">{qa.answer}</p>
                    </div>
                  </Card>
                ))
              ) : (
                <Card className="rounded-2xl border border-border p-8 shadow-sm text-center">
                  <p className="text-sm text-muted">No interview questions recorded yet.</p>
                </Card>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function StandardCandidateProfileView({
  profile,
  backTo,
}: CandidateProfileViewProps) {
  type StdProfileTab = 'overview' | 'evaluation' | 'actions';
  const [activeTab, setActiveTab] = useState<StdProfileTab>('overview');
  const stdTabBtn = (id: StdProfileTab) =>
    cn(
      'min-h-[38px] rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-[40px] sm:px-3 sm:text-xs',
      activeTab === id
        ? 'bg-surface text-primary shadow-sm'
        : 'text-muted hover:bg-surface/80 hover:text-foreground',
    );
  const ev = profile.evaluation;
  const skillsPool =
    profile.coreSkills.length > 0 ? profile.coreSkills : [...SAMPLE_SKILLS];
  const skillsPreview = profile.coreSkills.length === 0;
  const topicRows =
    ev.topicDepth.length > 0 ? ev.topicDepth : [...SAMPLE_TOPIC_DEPTH];
  const topicPreview = ev.topicDepth.length === 0;
  const riskList =
    ev.riskPoints.length > 0 ? ev.riskPoints : [...SAMPLE_RISK_POINTS];
  const riskPreview = ev.riskPoints.length === 0;
  const probeList =
    ev.areasToProbe.length > 0 ? ev.areasToProbe : [...SAMPLE_AREAS_TO_PROBE];
  const probePreview = ev.areasToProbe.length === 0;

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        to={backTo.to}
        className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-foreground)]"
      >
        <ArrowLeft className="h-4 w-4" />
        {backTo.label}
      </Link>

      <div
        className="mt-6 grid grid-cols-3 items-stretch gap-1 rounded-xl border border-border bg-muted-surface/50 p-1"
        role="tablist"
        aria-label="Candidate profile Ã¢â‚¬â€ priority order"
      >
        <button
          type="button"
          role="tab"
          id="std-tab-overview"
          aria-selected={activeTab === 'overview'}
          aria-controls="std-panel-overview"
          className={stdTabBtn('overview')}
          title="Identity, contact, resume"
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          id="std-tab-evaluation"
          aria-selected={activeTab === 'evaluation'}
          aria-controls="std-panel-evaluation"
          className={stdTabBtn('evaluation')}
          title="Full AI evaluation"
          onClick={() => setActiveTab('evaluation')}
        >
          Evaluation
        </button>
        <button
          type="button"
          role="tab"
          id="std-tab-actions"
          aria-selected={activeTab === 'actions'}
          aria-controls="std-panel-actions"
          className={stdTabBtn('actions')}
          title="Pipeline actions"
          onClick={() => setActiveTab('actions')}
        >
          Actions
        </button>
      </div>

      <div className="mt-6">
        {activeTab === 'overview' ? (
          <div
            id="std-panel-overview"
            role="tabpanel"
            aria-labelledby="std-tab-overview"
            className="mx-auto max-w-2xl space-y-6"
          >
          <Card className="rounded-2xl p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  {profile.fullName}
                </h1>
                <p className="mt-1 font-medium text-[var(--color-primary)]">
                  <DataOrSample
                    value={profile.title}
                    sample="Senior Product Engineer (preview title)"
                  />
                </p>
              </div>
              {profile.shortlisted && (
                <Badge variant="success">Shortlisted</Badge>
              )}
            </div>
            <ul className="mt-6 space-y-3 text-sm text-[var(--color-muted)]">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0" />
                <DataOrSample value={profile.email} sample={SAMPLE_CONTACT.email} />
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" />
                <DataOrSample value={profile.phone} sample={SAMPLE_CONTACT.phone} />
              </li>
              <li className="flex flex-wrap items-center gap-2">
                <span className="flex h-4 w-4 items-center justify-center text-xs font-bold">
                  Ã¢Å’â€º
                </span>
                {profile.yearsExperience > 0 ? (
                  `${profile.yearsExperience}+ Years`
                ) : (
                  <DataOrSample value="" sample={`${SAMPLE_YEARS_LABEL} (preview)`} />
                )}
              </li>
            </ul>
            <div className="mt-6">
              <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-muted">
                <span>Confidence</span>
                <span>{profile.confidencePct}%</span>
              </div>
              <ProgressBar value={profile.confidencePct} className="mt-2" />
            </div>
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Skills
                {skillsPreview ? (
                  <span className="ml-2 font-normal normal-case text-amber-700">
                    Ã‚Â· preview
                  </span>
                ) : null}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {skillsPool.map((s) => (
                  <span
                    key={s}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      skillsPreview
                        ? 'border border-dashed border-amber-200 bg-amber-50/80 text-amber-900'
                        : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    }`}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl p-6 shadow-sm">
            <h2 className="font-semibold text-foreground">Resume Preview</h2>
            <div className="mt-4 flex aspect-[3/4] items-center justify-center rounded-xl border border-dashed border-border bg-muted-surface text-sm text-muted">
              PDF preview
            </div>
          </Card>
          </div>
        ) : null}

        {activeTab === 'evaluation' ? (
          <div
            id="std-panel-evaluation"
            role="tabpanel"
            aria-labelledby="std-tab-evaluation"
            className="min-w-0"
          >
        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
                <Sparkles className="h-6 w-6 text-[var(--color-primary)]" />
                AI Evaluation Report
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Analyzed by Sara AI Ã‚Â· Automated Screen
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Overall score
              </p>
              <p className="text-4xl font-bold text-foreground">{ev.overallScore}</p>
              <div className="mt-2 flex justify-end">{decisionBadge(ev.decision)}</div>
            </div>
          </div>

          <blockquote className="mt-6 rounded-xl bg-muted-surface p-4 text-sm leading-relaxed text-foreground">
            <ProseOrSample
              value={ev.skillAssessment}
              sample={SAMPLE_SUMMARY}
              className="not-italic"
            />
          </blockquote>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-foreground">Consistency Analysis</h3>
              <ProseOrSample
                value={ev.consistencySummary}
                sample={SAMPLE_CONSISTENCY}
                className="mt-2 text-sm text-[var(--color-muted)]"
              />
              <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 p-3">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                  <AlertTriangle className="h-4 w-4" />
                  Potential flags
                </p>
                <ProseOrSample
                  value={ev.potentialFlags}
                  sample={SAMPLE_FLAGS}
                  className="mt-2 text-sm text-amber-900"
                />
                <p className="mt-3 text-xs font-semibold text-amber-800">
                  Areas to probe
                  {probePreview ? (
                    <span className="ml-1 font-normal text-amber-700">Ã‚Â· preview</span>
                  ) : null}
                </p>
                <ul className="mt-1 list-inside list-disc text-sm text-amber-900">
                  {probeList.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Risk Analysis</h3>
              {riskPreview ? (
                <p className="mt-1 text-xs text-amber-800">Preview items</p>
              ) : null}
              <ul className="mt-2 space-y-2">
                {riskList.map((r) => (
                  <li
                    key={r}
                    className="flex gap-2 text-sm text-foreground"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8">
            <h3 className="font-semibold text-foreground">Career Progression</h3>
            <ProseOrSample
              value={ev.careerProgression}
              sample={SAMPLE_CAREER}
              className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]"
            />
          </div>

          <div className="mt-8">
            <h3 className="font-semibold text-foreground">
              Topic Depth
              {topicPreview ? (
                <span className="ml-2 text-xs font-normal text-amber-700">
                  Ã‚Â· preview
                </span>
              ) : null}
            </h3>
            <div className="mt-4 space-y-4">
              {topicRows.map((t) => (
                <div key={t.label}>
                  <div className="flex justify-between text-sm font-medium text-foreground">
                    <span>{t.label}</span>
                    <span>
                      {t.score}/{t.max}
                    </span>
                  </div>
                  <ProgressBar
                    value={(t.score / t.max) * 100}
                    className="mt-2"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 rounded-xl bg-[var(--color-primary-soft)]/40 p-4">
            <h3 className="flex items-center gap-2 font-semibold text-foreground">
              <MessageCircle className="h-5 w-5 text-[var(--color-primary)]" />
              Communication Profile
            </h3>
            <ProseOrSample
              value={ev.communicationProfile}
              sample={SAMPLE_COMMUNICATION}
              className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]"
            />
          </div>
        </Card>
          </div>
        ) : null}

        {activeTab === 'actions' ? (
          <div
            id="std-panel-actions"
            role="tabpanel"
            aria-labelledby="std-tab-actions"
            className="mx-auto max-w-lg"
          >
            <Card className="rounded-2xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground">Pipeline</h2>
              <p className="mt-1 text-sm text-muted">
                Record your decision for this candidate after reviewing Overview and
                Evaluation.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" type="button" className="w-full sm:w-auto">
                  Reject
                </Button>
                <Button variant="cta" type="button" className="w-full gap-2 sm:w-auto">
                  <Sparkles className="h-4 w-4" />
                  Shortlist Candidate
                </Button>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function CandidateProfileView({ profile, backTo }: CandidateProfileViewProps) {
  if (profile.applicationContext) {
    return <ApplicationRecruiterProfile profile={profile} backTo={backTo} />;
  }

  return <StandardCandidateProfileView profile={profile} backTo={backTo} />;
}
