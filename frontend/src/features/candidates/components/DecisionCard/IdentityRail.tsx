import { Link } from 'react-router-dom';
import {
  Briefcase,
  ExternalLink,
  FileText,
  Globe,
  Link as LinkIcon,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Avatar } from '@/shared/ui/Avatar';
import { Pill } from '@/shared/ui/Pill';
import type { ApplicationReport } from '@/shared/types/domain';
import { describeWorkflow } from '@/shared/lib/workflow';

function relativeTime(iso?: string | null): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  const seconds = Math.max(1, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return `${days}d`;
}

function pickFD(formData: Record<string, unknown> | null | undefined, ...keys: string[]): string | null {
  if (!formData) return null;
  for (const k of keys) {
    const v = formData[k];
    if (typeof v === 'string' && v.trim().length > 0) return v;
    if (typeof v === 'number') return String(v);
  }
  return null;
}

function pickBool(formData: Record<string, unknown> | null | undefined, key: string): boolean | null {
  if (!formData) return null;
  const v = formData[key];
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === 'yes') return true;
  if (v === 'false' || v === 'no') return false;
  return null;
}

function LogisticsRow({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof MapPin;
  label: string;
  value: string | null;
  hint?: string | null;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-muted-2" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-2">{label}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-ink">{value ?? <span className="text-muted-2">—</span>}</div>
        {hint && value && <div className="mt-0.5 text-[11.5px] text-muted">{hint}</div>}
      </div>
    </div>
  );
}

function QuickLink({
  href,
  icon: Icon,
  label,
  external,
}: {
  href?: string | null;
  icon: typeof Mail;
  label: string;
  external?: boolean;
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition hover:bg-surface-2"
    >
      <Icon className="h-3.5 w-3.5 text-muted-2" aria-hidden />
      <span className="truncate">{label}</span>
      {external && <ExternalLink className="h-3 w-3 text-muted-2" aria-hidden />}
    </a>
  );
}

export function IdentityRail({ report, jobId }: { report: ApplicationReport; jobId?: string }) {
  const candidate = report.candidate;
  const fd = report.formData;

  const location = candidate?.location ?? pickFD(fd, 'current_city', 'location');
  const role = candidate?.headline ?? pickFD(fd, 'current_role', 'headline');
  const company = pickFD(fd, 'current_company', 'company');
  const years = candidate?.yearsExperience ?? Number(pickFD(fd, 'years_of_experience', 'yearsExperience') ?? '');
  const yearsLabel = Number.isFinite(years) && years > 0 ? `${years}y experience` : null;
  const expectedCtc = pickFD(fd, 'expected_ctc', 'expectedCtc');
  const currentCtc = pickFD(fd, 'current_ctc', 'currentCtc');
  const noticeDays = pickFD(fd, 'notice_period', 'noticePeriod');
  const workAuthStr = pickFD(fd, 'work_auth_status', 'workAuthStatus');
  const workAuthBool = pickBool(fd, 'work_auth_status') ?? pickBool(fd, 'workAuthStatus');
  const visaStr = pickFD(fd, 'visa_sponsorship_needed', 'visaSponsorshipNeeded');
  const visaBool = pickBool(fd, 'visa_sponsorship_needed') ?? pickBool(fd, 'visaSponsorshipNeeded');
  const relocate = pickFD(fd, 'relocation_status', 'relocationStatus');
  const linkedin = pickFD(fd, 'linkedin_url', 'linkedin', 'linkedinUrl');
  const portfolio = pickFD(fd, 'portfolio_url', 'portfolio', 'portfolioUrl');
  const resumeViewPath =
    jobId && report.applicationId
      ? `/jobs/${jobId}/candidates/${report.applicationId}/resume`
      : null;

  const phase = describeWorkflow(report.status, report.stage1Score, null);
  const waiting = relativeTime(report.updatedAt);
  const isWaitingForRecruiter = report.status === 'review_ready';

  const salaryLine = expectedCtc
    ? currentCtc
      ? `${currentCtc} → ${expectedCtc}`
      : expectedCtc
    : null;
  const salaryHint = noticeDays ? `notice ${noticeDays}` : null;

  const workAuthLine =
    workAuthStr ??
    (workAuthBool === true ? 'Authorized to work' : workAuthBool === false ? 'Not authorized' : null);
  const visaLine =
    visaStr ??
    (visaBool === true ? 'Needs sponsorship' : visaBool === false ? 'No sponsorship needed' : null);
  const workAuthHint = visaLine ?? null;

  const locationHint = relocate ? `open to: ${relocate}` : null;
  const roleHint = company ? `@ ${company}` : null;

  return (
    <aside className="flex flex-col gap-5 rounded-md border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <Avatar name={candidate?.name ?? '?'} size={40} tone="accent" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[18px] font-semibold leading-tight tracking-tight text-ink">
            {candidate?.name ?? 'Candidate'}
          </h1>
          {role && <div className="mt-0.5 truncate text-[12.5px] text-muted">{role}</div>}
          {company && <div className="text-[12px] text-muted-2">@ {company}</div>}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Pill tone={isWaitingForRecruiter ? 'warn' : 'neutral'}>{phase.label}</Pill>
        {waiting && (
          <div className="text-[11.5px] text-muted">
            {isWaitingForRecruiter ? 'Waiting on you · ' : 'Updated '}
            {waiting} ago
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <LogisticsRow icon={MapPin} label="Location" value={location} hint={locationHint} />
        <LogisticsRow icon={Briefcase} label="Experience" value={yearsLabel} hint={roleHint} />
        <LogisticsRow icon={Wallet} label="Compensation" value={salaryLine} hint={salaryHint} />
        <LogisticsRow icon={ShieldCheck} label="Work auth" value={workAuthLine} hint={workAuthHint} />
      </div>

      <div className="flex flex-col gap-1.5 border-t border-line pt-4">
        {resumeViewPath ? (
          <Link
            to={resumeViewPath}
            className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition hover:bg-surface-2"
          >
            <FileText className="h-3.5 w-3.5 text-muted-2" aria-hidden />
            <span className="truncate">View resume</span>
          </Link>
        ) : null}
        <QuickLink href={linkedin} icon={LinkIcon} label="LinkedIn" external />
        <QuickLink href={portfolio} icon={Globe} label="Portfolio" external />
        {candidate?.email && (
          <QuickLink href={`mailto:${candidate.email}`} icon={Mail} label={candidate.email} />
        )}
        {candidate?.phone && (
          <QuickLink href={`tel:${candidate.phone}`} icon={Phone} label={candidate.phone} />
        )}
      </div>
    </aside>
  );
}
