import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { FileText, Loader2, UploadCloud } from 'lucide-react';
import {
  fetchPublicJob,
  submitExternalApply,
  validateApplyPayload,
  type ExternalApplyPayload,
} from '@/features/candidate-portal/services/applyApi';
import type { Job } from '@/shared/types/domain';
import { useTenant } from '@/features/tenant/TenantContext';
import { Pill } from '@/shared/ui/Pill';
import { ToneBanner } from '@/shared/ui/ToneBanner';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { cn } from '@/shared/ui/cn';
import { normalizeRecaptchaSiteKey, useRecaptcha } from '@/features/candidate-portal/hooks/useRecaptcha';

const NOTICE_VERSION = '1.0';
const RESUME_MAX_BYTES = 5 * 1024 * 1024;



const QUALIFICATION_OPTIONS = ['High school', 'Diploma', 'Bachelor’s', 'Master’s', 'PhD', 'Other'];
const NOTICE_PERIOD_OPTIONS = ['Immediate', '15 days', '30 days', '60 days', '90 days', 'Other'];
const RELOCATION_OPTIONS = [
  { value: 'open to relocate', label: 'Open to relocate' },
  { value: 'open to discuss', label: 'Open to discuss' },
  { value: 'not relocating', label: 'Not relocating' },
  { value: 'already in city', label: 'Already in city' },
];

function isValidEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());
}

function isLikelyPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

function isLinkedinUrl(value: string): boolean {
  if (!value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') && /linkedin\.com/i.test(url.host);
  } catch {
    return false;
  }
}

function isHttpUrl(value: string): boolean {
  if (!value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPositiveNumber(value: string): boolean {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

function safeNumber(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function deriveCountryFromLocation(location?: string): string {
  if (!location) return 'India';
  const trimmed = location.trim();
  if (!trimmed) return 'India';
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  return parts[parts.length - 1] || 'India';
}

export function ExternalApplyPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { tenant } = useTenant();
  const resolvedJobId = jobId?.trim() ?? '';

  const siteKey = normalizeRecaptchaSiteKey(import.meta.env.VITE_RECAPTCHA_SITE_KEY);
  const { executeRecaptcha, isReady } = useRecaptcha(siteKey);



  const jobQuery = useQuery({
    queryKey: ['public-jobs', resolvedJobId],
    queryFn: () => fetchPublicJob(resolvedJobId),
    enabled: Boolean(resolvedJobId),
  });

  const [resume, setResume] = useState<File | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [city, setCity] = useState('');
  const [yearsExperience, setYearsExperience] = useState('');
  const [currentRole, setCurrentRole] = useState('');
  const [qualification, setQualification] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [startDate, setStartDate] = useState('');
  const [relocationStatus, setRelocationStatus] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [workAuth, setWorkAuth] = useState<boolean | null>(null);
  const [visaSponsorship, setVisaSponsorship] = useState<boolean | null>(null);
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [futureOpportunities, setFutureOpportunities] = useState(false);
  const [consent, setConsent] = useState(false);
  const [accuracy, setAccuracy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: submitExternalApply,
    onSuccess: (response) => {
      if (response.applicationId) navigate(`/applications/${response.applicationId}/status`);
      else navigate('/');
    },
    onError: (e: Error) => setError(e.message),
  });

  if (!resolvedJobId) return <Navigate to="/" replace />;
  if (jobQuery.isLoading) return <LoadingBlock label="Loading role" />;
  if (jobQuery.isError)
    return <ErrorBlock message={jobQuery.error.message} onRetry={() => void jobQuery.refetch()} />;
  if (!jobQuery.data) return null;

  const job = jobQuery.data;

  // Early gate — show a closed/paused template before rendering the form
  if (job.status !== 'open') {
    return <JobClosedPage job={job} />;
  }

  const currency = (job.salaryRange?.currency ?? '').trim() || 'INR';
  const country = deriveCountryFromLocation(job.location);

  const errs = {
    resume: !resume ? 'Please attach your resume.' : null,
    name: !name.trim() ? 'Required' : null,
    email: !email.trim() ? 'Required' : !isValidEmail(email) ? 'Invalid email' : null,
    phone: !phone.trim() ? 'Required' : !isLikelyPhone(phone) ? 'Invalid phone' : null,
    linkedin: !linkedin.trim() ? 'Required' : !isLinkedinUrl(linkedin) ? 'Must be a linkedin.com URL' : null,
    city: !city.trim() ? 'Required' : null,
    currentRole: !currentRole.trim() ? 'Required' : null,
    qualification: !qualification ? 'Required' : null,
    noticePeriod: !noticePeriod ? 'Required' : null,
    startDate: !startDate ? 'Required' : null,
    relocationStatus: !relocationStatus ? 'Required' : null,
    expectedCtc: expectedCtc.trim() && !isPositiveNumber(expectedCtc) ? 'Enter a positive amount' : null,
    currentCtc: currentCtc.trim() && !isPositiveNumber(currentCtc) ? 'Enter a positive amount' : null,
    workAuth: workAuth === null ? 'Please answer' : null,
    visaSponsorship: visaSponsorship === null ? 'Please answer' : null,
    portfolioUrl: portfolioUrl.trim() && !isHttpUrl(portfolioUrl) ? 'Enter a valid URL' : null,
    consent: !consent ? 'Required to submit' : null,
    accuracy: !accuracy ? 'Required to submit' : null,
  };
  const isInvalid = Object.values(errs).some(Boolean);

  function pickResume(file: File | null) {
    setResumeError(null);
    if (!file) {
      setResume(null);
      return;
    }
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setResumeError('Please upload a PDF resume.');
      return;
    }
    if (file.size > RESUME_MAX_BYTES) {
      setResumeError('Resume must be 5 MB or smaller.');
      return;
    }
    setResume(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    setError(null);
    if (isInvalid || !resume) return;

    let recaptchaToken = 'test_token';
    if (siteKey) {
      try {
        const token = await executeRecaptcha('submit_application');
        if (!token) {
          setError('Security verification could not be completed. Please wait a moment and try again.');
          return;
        }
        recaptchaToken = token;
      } catch (err) {
        console.warn('[reCAPTCHA] Failed to execute:', err);
        setError('Security verification could not be completed. Please wait a moment and try again.');
        return;
      }
    }

    const payload: ExternalApplyPayload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      job_id: resolvedJobId,
      recaptcha_token: recaptchaToken,
      resume,
      form_data: {
        preferred_name: name.trim(),
        current_city: city.trim(),
        relocation_status: relocationStatus,
        linkedin_url: linkedin.trim(),
        portfolio_url: portfolioUrl.trim(),
        future_opportunities_consent: futureOpportunities,
        years_of_experience: safeNumber(yearsExperience),
        current_role: currentRole.trim(),
        highest_qualification: qualification,
        notice_period: noticePeriod,
        earliest_start_date: startDate,
        expected_ctc: safeNumber(expectedCtc),
        current_ctc: safeNumber(currentCtc),
        work_auth_status: workAuth === true,
        visa_sponsorship_needed: visaSponsorship === true,
        has_relative: false,
        has_non_compete: false,
        other_conflict: false,
        skills: [],
        data_processing_consent: consent,
        accuracy_declaration: accuracy,
        privacy_notice_seen: true,
        privacy_notice_version: NOTICE_VERSION,
        privacy_notice_seen_at: new Date().toISOString(),
      },
    };

    const validation = validateApplyPayload(payload);
    if (validation) {
      setError(validation);
      return;
    }
    submitMutation.mutate(payload);
  }

  return (
    <div className="min-h-screen bg-background pb-16 text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-5 py-3 text-[13px]">
          <span className="font-semibold tracking-tight text-ink">{tenant?.name ?? 'Careers'}</span>
          <span className="text-muted-2">·</span>
          <span className="text-muted">Apply</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">
        <Link to="/" className="tb-focus mb-4 inline-block text-[13px] text-muted hover:text-ink">
          ← All roles
        </Link>
        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">{job.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2 text-[13px] text-muted">
          {job.department && <Pill tone="neutral">{job.department}</Pill>}
          {job.location && <span>{job.location}</span>}
          {job.workType && (
            <>
              <span className="text-muted-2">·</span>
              <span>{job.workType}</span>
            </>
          )}
        </div>

        <p className="mt-4 text-[14px] leading-relaxed text-muted">
          About 3 minutes. Upload your resume first, then confirm a few details.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5" noValidate>
          <Section number={1} title="Resume" required>
            {!resume ? (
              <label
                className={cn(
                  'tb-focus flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed bg-surface p-8 text-center transition hover:bg-surface-2',
                  showErrors && errs.resume ? 'border-bad-100' : 'border-line',
                )}
              >
                <UploadCloud className="h-7 w-7 text-muted-2" />
                <div className="text-[14px] font-medium text-ink">Drop your resume or tap to browse</div>
                <div className="text-[12px] text-muted">PDF only, up to 5 MB</div>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => pickResume(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 py-3">
                <FileText className="h-5 w-5 flex-shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-ink">{resume.name}</div>
                  <div className="text-[11.5px] text-muted">{(resume.size / 1024).toFixed(0)} KB · uploaded</div>
                </div>
                <button
                  type="button"
                  onClick={() => setResume(null)}
                  className="tb-focus rounded text-[12px] text-muted hover:text-ink"
                >
                  Remove
                </button>
              </div>
            )}
            {resumeError && <FieldError message={resumeError} />}
            {showErrors && errs.resume && !resumeError && <FieldError message={errs.resume} />}
          </Section>

          <Section number={2} title="About you" required>
            <Field label="Full name" error={showErrors ? errs.name : null}>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Email" error={showErrors ? errs.email : null}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                />
              </Field>
              <Field label="Phone" error={showErrors ? errs.phone : null}>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                />
              </Field>
            </div>
            <Field label="LinkedIn URL" error={showErrors ? errs.linkedin : null}>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/…"
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Current city" error={showErrors ? errs.city : null}>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                />
              </Field>
              <Field label="Years of experience" hint="optional">
                <input
                  type="number"
                  min={0}
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                />
              </Field>
            </div>
          </Section>

          <Section number={3} title="Role & availability" required>
            <Field label="Current role" error={showErrors ? errs.currentRole : null}>
              <input
                type="text"
                value={currentRole}
                onChange={(e) => setCurrentRole(e.target.value)}
                placeholder="e.g. Backend Engineer at Acme"
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Highest qualification" error={showErrors ? errs.qualification : null}>
                <select
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                >
                  <option value="">Select…</option>
                  {QUALIFICATION_OPTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Notice period" error={showErrors ? errs.noticePeriod : null}>
                <select
                  value={noticePeriod}
                  onChange={(e) => setNoticePeriod(e.target.value)}
                  className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
                >
                  <option value="">Select…</option>
                  {NOTICE_PERIOD_OPTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Earliest start date" error={showErrors ? errs.startDate : null}>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              />
            </Field>
          </Section>

          <Section number={4} title="Compensation & authorization" required>
            <Field label="Relocation status" error={showErrors ? errs.relocationStatus : null}>
              <select
                value={relocationStatus}
                onChange={(e) => setRelocationStatus(e.target.value)}
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              >
                <option value="">Select…</option>
                {RELOCATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Expected CTC" hint="optional" error={showErrors ? errs.expectedCtc : null}>
                <CurrencyInput
                  value={expectedCtc}
                  onChange={setExpectedCtc}
                  currency={currency}
                  placeholder="e.g. 2500000"
                />
              </Field>
              <Field label="Current CTC" hint="optional" error={showErrors ? errs.currentCtc : null}>
                <CurrencyInput
                  value={currentCtc}
                  onChange={setCurrentCtc}
                  currency={currency}
                  placeholder="e.g. 2000000"
                />
              </Field>
            </div>
            <Field
              label={`Are you legally authorized to work in ${country}?`}
              error={showErrors ? errs.workAuth : null}
            >
              <YesNoToggle value={workAuth} onChange={setWorkAuth} ariaLabel="Work authorization" />
            </Field>
            <Field
              label="Will you require visa sponsorship now or in the future?"
              error={showErrors ? errs.visaSponsorship : null}
            >
              <YesNoToggle value={visaSponsorship} onChange={setVisaSponsorship} ariaLabel="Visa sponsorship" />
            </Field>
            <Field label="Portfolio URL" hint="optional" error={showErrors ? errs.portfolioUrl : null}>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://…"
                className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none"
              />
            </Field>
            <Checkbox
              checked={futureOpportunities}
              onChange={setFutureOpportunities}
              label="Keep my profile for similar future roles for up to 18 months."
            />
          </Section>

          <Section number={5} title="Consent">
            <div className="rounded-md border border-line bg-surface-2 p-4 text-[12.5px] leading-relaxed text-ink">
              <strong className="text-ink">How we use your data:</strong> AI agents review your resume and Stage 2
              audio interview to generate a recommendation. A recruiter makes every hiring decision. Your data is
              processed under {tenant?.name ?? 'this organisation'}'s privacy notice and applicable GDPR / DPDPA rules.
            </div>
            <Checkbox
              checked={consent}
              onChange={setConsent}
              error={showErrors ? errs.consent : null}
              label="I consent to my data being processed for this application."
            />
            <Checkbox
              checked={accuracy}
              onChange={setAccuracy}
              error={showErrors ? errs.accuracy : null}
              label="I confirm the information I've provided is accurate."
            />
          </Section>

          {error && <ToneBanner tone="bad">{error}</ToneBanner>}
          {siteKey && !isReady && (
            <p className="text-[12px] text-muted">Loading security verification before submission…</p>
          )}

          <button
            type="submit"
            disabled={submitMutation.isPending || Boolean(siteKey) && !isReady}
            className="tb-focus mt-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-3 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting…
              </>
            ) : siteKey && !isReady ? (
              'Loading security check…'
            ) : (
              'Submit application'
            )}
          </button>
        </form>
      </main>
    </div>
  );
}

function Section({
  number,
  title,
  required,
  children,
}: {
  number: number;
  title: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-sm">
      <div className="mb-3.5 flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-semibold text-ink">
          {number}
        </span>
        <h2 className="text-[14px] font-semibold tracking-tight text-ink">{title}</h2>
        {required && <span className="text-[10.5px] font-medium uppercase tracking-wider text-warn-700">required</span>}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
        {label}
        {hint && <span className="text-[11px] font-normal text-muted">{hint}</span>}
      </span>
      {children}
      {error && <span className="text-[11.5px] text-bad-700">{error}</span>}
    </label>
  );
}

function FieldError({ message }: { message: string }) {
  return <div className="text-[11.5px] text-bad-700">{message}</div>;
}

function CurrencyInput({
  value,
  onChange,
  currency,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  currency: string;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="tb-focus w-full rounded-md border border-line bg-surface px-3 py-2 pr-14 text-[14px] text-ink outline-none"
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[12px] font-medium tracking-wide text-muted">
        {currency}
      </span>
    </div>
  );
}

function YesNoToggle({
  value,
  onChange,
  ariaLabel,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="grid grid-cols-2 gap-2">
      <ToggleButton selected={value === true} onClick={() => onChange(true)} label="Yes" />
      <ToggleButton selected={value === false} onClick={() => onChange(false)} label="No" />
    </div>
  );
}

function ToggleButton({
  selected,
  onClick,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'tb-focus rounded-md px-3 py-2 text-[13px] font-medium transition',
        selected
          ? 'border border-line bg-surface text-ink shadow-sm'
          : 'border border-transparent bg-surface-2 text-muted hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}

function Checkbox({
  checked,
  onChange,
  label,
  error,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  error?: string | null;
}) {
  return (
    <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4"
      />
      <span>
        {label}
        {error && <span className="ml-2 text-[11.5px] text-bad-700">{error}</span>}
      </span>
    </label>
  );
}

// ── Closed / Paused job template ──────────────────────────────────────────────
function JobClosedPage({ job }: { job: Job }) {
  const { tenant } = useTenant();
  const isPaused = job.status === 'paused';

  return (
    <div className="min-h-screen bg-background pb-16 text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-5 py-3 text-[13px]">
          <span className="font-semibold tracking-tight text-ink">{tenant?.name ?? 'Careers'}</span>
          <span className="text-muted-2">·</span>
          <span className="text-muted">Apply</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">
        <Link to="/" className="tb-focus mb-4 inline-block text-[13px] text-muted hover:text-ink">
          ← All roles
        </Link>

        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">
          {job.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          {job.department && <Pill tone="neutral">{job.department}</Pill>}
          {job.location && <span>{job.location}</span>}
          {job.workType && (
            <>
              <span className="text-muted-2">·</span>
              <span>{job.workType}</span>
            </>
          )}
        </div>

        <div className="mt-8 rounded-md border border-accent-line bg-accent-soft px-5 py-4">
          <p className="text-[15px] font-semibold leading-snug tracking-tight text-ink">
            {isPaused
              ? 'Applications for this role are temporarily unavailable.'
              : 'This role is no longer accepting applications.'}
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {isPaused
              ? 'New applications cannot be submitted until this posting is active again.'
              : 'New applications cannot be submitted for this position.'}
          </p>
        </div>
      </main>
    </div>
  );
}
