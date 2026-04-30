import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  type ApplySubmitResponse,
  type ExternalApplyFormDataJson,
  type ExternalApplyPayload,
  submitExternalApply,
  validateApplyPayload,
} from '@/modules/jobs/services/applyService';
import { useJobQuery } from '@/modules/jobs/hooks/useJobQuery';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import { ThemePreferenceControl } from '@/shared/components/ThemePreferenceControl';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

type SkillDraft = {
  id: string;
  skill_name: string;
  proficiency_level: string;
};

function newSkillRow(): SkillDraft {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `sk-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    skill_name: '',
    proficiency_level: 'Intermediate',
  };
}

function skillDraftFromName(
  skillName: string,
  proficiencyLevel = 'Intermediate',
): SkillDraft {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `sk-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    skill_name: skillName,
    proficiency_level: proficiencyLevel,
  };
}

const selectClassName =
  'w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const fileInputClassName =
  'block w-full cursor-pointer rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-muted-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-border';

const sectionCardClass =
  'space-y-4 rounded-lg border border-border bg-muted-surface/30 p-5 sm:p-6 shadow-sm';

const sectionTitleClass = 'text-sm font-semibold uppercase tracking-wide text-muted';

function checkboxFromBoolean(value: boolean): 'Yes' | 'No' {
  return value ? 'Yes' : 'No';
}

function isValidWebUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isLikelyPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

const APPLY_STEPS = [
  { title: 'Contact', hint: 'How we reach you' },
  { title: 'Profile', hint: 'Location and links' },
  { title: 'Resume', hint: 'Upload your CV' },
  { title: 'Experience', hint: 'Role and availability' },
  { title: 'Compensation', hint: 'Pay and work authorization' },
  { title: 'Compliance', hint: 'Disclosures and skills' },
  { title: 'Review', hint: 'Confirm and submit' },
] as const;

const LAST_STEP_INDEX = APPLY_STEPS.length - 1;

const APPLY_BANNER_SRC = '/apply-banner.svg';

type ApplyHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  meta?: ReactNode;
};

function ApplyHero({ eyebrow, title, description, meta }: ApplyHeroProps) {
  return (
    <header className="relative isolate overflow-hidden border-b border-white/10 bg-slate-950">
      <img
        src={APPLY_BANNER_SRC}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.92]"
        decoding="async"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/93 to-slate-900/50"
        aria-hidden
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35"
        aria-hidden
      />
      <ThemePreferenceControl
        className="absolute right-4 top-4 z-20 sm:right-8 sm:top-6"
        buttonClassName="text-white/85 hover:bg-white/10 hover:text-white focus-visible:ring-offset-slate-950"
      />
      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-16 lg:pb-28">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300/95 sm:text-xs">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-sans text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200/95 sm:text-base">
          {description}
        </p>
        {meta ? <div className="mt-4">{meta}</div> : null}
      </div>
    </header>
  );
}

export function ExternalApplyPage() {
  const { jobId } = useParams<{ jobId: string }>();
  useDocumentTitle('External Candidate Apply · Talent Bridge');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [currentCity, setCurrentCity] = useState('');
  const [relocationStatus, setRelocationStatus] = useState('open to relocate');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [genderIdentity, setGenderIdentity] = useState('Female');
  const [disabilityStatus, setDisabilityStatus] = useState('No');
  const [veteranStatus, setVeteranStatus] = useState('No');
  const [futureOpportunitiesConsent, setFutureOpportunitiesConsent] = useState(true);
  const [yearsOfExperience, setYearsOfExperience] = useState('0');
  const [currentRole, setCurrentRole] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [earliestStartDate, setEarliestStartDate] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [workAuthStatus, setWorkAuthStatus] = useState(true);
  const [visaSponsorshipNeeded, setVisaSponsorshipNeeded] = useState(false);
  const [hasRelative, setHasRelative] = useState(false);
  const [relativeDetails, setRelativeDetails] = useState('');
  const [hasNonCompete, setHasNonCompete] = useState(false);
  const [nonCompeteDetails, setNonCompeteDetails] = useState('');
  const [otherConflict, setOtherConflict] = useState(false);
  const [otherConflictDetails, setOtherConflictDetails] = useState('');
  const [dataProcessingConsent, setDataProcessingConsent] = useState(false);
  const [accuracyDeclaration, setAccuracyDeclaration] = useState(false);
  const [privacyNoticeSeen, setPrivacyNoticeSeen] = useState(false);
  const [skills, setSkills] = useState<SkillDraft[]>(() => [newSkillRow()]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitResult, setSubmitResult] = useState<ApplySubmitResponse | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  const resolvedJobId =
    (jobId?.trim() || import.meta.env.VITE_APPLY_JOB_ID?.trim() || '') || '';
  const jobQuery = useJobQuery(resolvedJobId || undefined);
  const hydratedSkillSignatureRef = useRef('');

  const jobSkillNames = useMemo(() => {
    const raw = jobQuery.data?.coreSkills ?? [];
    return [...new Set(raw.map((s) => s.trim()).filter(Boolean))];
  }, [jobQuery.data?.coreSkills]);
  const hasJobSkills = jobSkillNames.length > 0;
  const jobSkillSignature = jobSkillNames.join('||');

  const mutation = useMutation({
    mutationFn: (payload: ExternalApplyPayload) => submitExternalApply(payload),
    onSuccess: (data: ApplySubmitResponse) => {

      setSubmitResult(data);
      setIsSubmitted(true);
    },
  });

  function updateSkill(index: number, patch: Partial<SkillDraft>) {
    setSkills((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function addSkill() {
    setSkills((prev) => [...prev, newSkillRow()]);
  }

  function removeSkill(index: number) {
    setSkills((prev) => prev.filter((_, i) => i !== index));
  }

  useEffect(() => {
    hydratedSkillSignatureRef.current = '';
    setSkills([newSkillRow()]);
  }, [resolvedJobId]);

  useEffect(() => {
    if (!hasJobSkills) return;
    if (hydratedSkillSignatureRef.current === jobSkillSignature) return;
    setSkills((prev) => {
      const bySkillLower = new Map(
        prev.map((row) => [row.skill_name.trim().toLowerCase(), row.proficiency_level]),
      );
      return jobSkillNames.map((name) =>
        skillDraftFromName(
          name,
          bySkillLower.get(name.toLowerCase()) ?? 'Intermediate',
        ),
      );
    });
    hydratedSkillSignatureRef.current = jobSkillSignature;
  }, [hasJobSkills, jobSkillNames, jobSkillSignature]);

  function validateApplyStep(current: number): string | null {
    switch (current) {
      case 0:
        if (!fullName.trim()) return 'Please enter your full name.';
        if (!email.trim()) return 'Please enter your email.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          return 'Please enter a valid email address.';
        }
        if (!phone.trim()) return 'Please enter your phone number.';
        if (!isLikelyPhone(phone)) {
          return 'Please enter a valid phone number (8-15 digits).';
        }
        return null;
      case 1:
        if (!preferredName.trim()) return 'Please enter a preferred name.';
        if (!currentCity.trim()) return 'Please enter your current city.';
        if (!linkedinUrl.trim()) return 'Please enter your LinkedIn URL.';
        if (!isValidWebUrl(linkedinUrl)) {
          return 'Please enter a valid LinkedIn URL (https://...).';
        }
        if (!/linkedin\.com/i.test(linkedinUrl)) {
          return 'Please enter a LinkedIn profile URL from linkedin.com.';
        }
        if (portfolioUrl.trim() && !isValidWebUrl(portfolioUrl)) {
          return 'Please enter a valid portfolio URL (https://...) or leave it blank.';
        }
        return null;
      case 2:
        if (!resumeFile || resumeFile.size === 0) {
          return 'Please choose a resume file before continuing.';
        }
        return null;
      case 3:
        if (!yearsOfExperience.trim()) return 'Please enter years of experience.';
        if (Number.parseFloat(yearsOfExperience) < 0) {
          return 'Years of experience cannot be negative.';
        }
        if (!currentRole.trim()) return 'Please enter your current role.';
        if (!highestQualification.trim()) return 'Please select highest qualification.';
        if (!noticePeriod.trim()) return 'Please select a notice period.';
        if (!earliestStartDate.trim()) return 'Please select an earliest start date.';
        return null;
      case 4:
        if (expectedCtc.trim() && Number.parseFloat(expectedCtc) < 0) {
          return 'Expected CTC cannot be negative.';
        }
        if (currentCtc.trim() && Number.parseFloat(currentCtc) < 0) {
          return 'Current CTC cannot be negative.';
        }
        return null;
      case 5:
        if (hasRelative && !relativeDetails.trim()) {
          return 'Please describe the relative in the organization.';
        }
        if (hasNonCompete && !nonCompeteDetails.trim()) {
          return 'Please provide non-compete details.';
        }
        if (otherConflict && !otherConflictDetails.trim()) {
          return 'Please describe the other conflict.';
        }
        return null;
      case 6:
        if (!dataProcessingConsent || !accuracyDeclaration || !privacyNoticeSeen) {
          return 'Please confirm all three declarations before submitting.';
        }
        return null;
      default:
        return null;
    }
  }

  function goNext() {
    setLocalError(null);
    const err = validateApplyStep(step);
    if (err) {
      setLocalError(err);
      return;
    }
    setStep((s) => Math.min(s + 1, LAST_STEP_INDEX));
  }

  function goPrevious() {
    setLocalError(null);
    setStep((s) => Math.max(0, s - 1));
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    if (step < LAST_STEP_INDEX) {
      goNext();
      return;
    }
    if (!resolvedJobId) {
      setLocalError(
        'Missing job id. Use a link like /apply/44444444-4444-4444-4444-444444444445 or set VITE_APPLY_JOB_ID in .env.local.',
      );
      return;
    }
    if (!resumeFile) {
      return;
    }

    const form_data: ExternalApplyFormDataJson = {
      preferred_name: preferredName.trim(),
      current_city: currentCity.trim(),
      relocation_status: relocationStatus.trim(),
      linkedin_url: linkedinUrl.trim(),
      portfolio_url: portfolioUrl.trim(),
      gender_identity: genderIdentity.trim(),
      disability_status: disabilityStatus.trim(),
      veteran_status: veteranStatus.trim(),
      future_opportunities_consent: futureOpportunitiesConsent,
      years_of_experience: Number.parseFloat(yearsOfExperience) || 0,
      current_role: currentRole.trim(),
      highest_qualification: highestQualification.trim(),
      notice_period: noticePeriod.trim(),
      earliest_start_date: earliestStartDate.trim() || undefined,
      expected_ctc: Number.parseFloat(expectedCtc) || 0,
      current_ctc: Number.parseFloat(currentCtc) || 0,
      work_auth_status: workAuthStatus,
      visa_sponsorship_needed: visaSponsorshipNeeded,
      has_relative: hasRelative,
      has_non_compete: hasNonCompete,
      other_conflict: otherConflict,
      data_processing_consent: dataProcessingConsent,
      accuracy_declaration: accuracyDeclaration,
      privacy_notice_seen: privacyNoticeSeen,
      privacy_notice_seen_at: new Date().toISOString(),
      skills: skills
        .map((row) => ({
          skill_name: row.skill_name.trim(),
          proficiency_level: row.proficiency_level.trim(),
        }))
        .filter((row) => row.skill_name),
    };

    const recaptcha_token =
      import.meta.env.VITE_APPLY_RECAPTCHA_TOKEN?.trim() || 'test_token';

    const payload: ExternalApplyPayload = {
      name: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      job_id: resolvedJobId,
      recaptcha_token,
      resume: resumeFile,
      form_data,
    };

    const validationError = validateApplyPayload(payload);
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    mutation.mutate(payload);
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-[var(--color-background)]">
        <ApplyHero
          eyebrow="Talent Bridge · Careers"
          title="Application received"
          description="Thank you for applying. Your submission has been recorded securely. Our talent team will review your profile and contact you if there is a strong match."
        />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-14 sm:px-6 sm:pb-16 -mt-14 sm:-mt-20">
          <div className="rounded-xl border border-border bg-surface p-6 shadow-[0_22px_55px_-14px_rgba(15,23,42,0.2)] ring-1 ring-black/[0.04] dark:shadow-[0_22px_55px_-14px_rgba(0,0,0,0.55)] dark:ring-white/[0.06] sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Reference
            </p>
            {submitResult?.application_id ? (
              <p className="mt-2 text-sm text-foreground">
                Application ID:{' '}
                <code className="rounded-md border border-border bg-muted-surface/60 px-2.5 py-1 font-mono text-xs">
                  {submitResult.application_id}
                </code>
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted">
                You may close this window. If you need to follow up, include your email and the
                role you applied for in any correspondence.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-background)]">
      <ApplyHero
        eyebrow="Talent Bridge · Careers"
        title="Apply for this role"
        description="Complete the steps below with accurate, up-to-date information. We treat every application confidentially and review each profile with care."
        meta={
          resolvedJobId ? (
            <p className="text-xs text-slate-300/95 sm:text-sm">
              <span className="font-medium text-slate-100">Job reference</span>{' '}
              <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white sm:text-xs">
                {resolvedJobId}
              </span>
            </p>
          ) : null
        }
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-12 sm:px-6 sm:pb-16 -mt-14 sm:-mt-20">
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.2)] ring-1 ring-black/[0.04] dark:shadow-[0_22px_55px_-14px_rgba(0,0,0,0.55)] dark:ring-white/[0.06]">
          <div className="border-b border-border bg-gradient-to-br from-muted-surface/80 to-muted-surface/40 px-5 py-5 sm:px-8 sm:py-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                  Application form
                </h2>
                <p className="mt-1 text-xs text-muted sm:text-sm">
                  Required fields are marked with <span className="text-danger">*</span>
                </p>
              </div>
              <p className="text-sm font-medium text-foreground sm:text-right">
                <span className="text-muted">Step </span>
                {step + 1}
                <span className="text-muted"> / {APPLY_STEPS.length}</span>
                <span className="hidden text-muted sm:inline"> · {APPLY_STEPS[step].hint}</span>
              </p>
            </div>
            <p className="mt-2 text-xs text-muted sm:hidden">{APPLY_STEPS[step].hint}</p>
            <div className="mt-4" role="navigation" aria-label="Application steps">
              <div className="mb-2 flex flex-wrap gap-1.5 sm:gap-2">
                {APPLY_STEPS.map((s, i) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => {
                      if (i < step) {
                        setLocalError(null);
                        setStep(i);
                      }
                    }}
                    disabled={i > step}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs ${
                      i === step
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-sm'
                        : i < step
                          ? 'cursor-pointer border-border bg-surface text-foreground hover:bg-border'
                          : 'cursor-not-allowed border-border bg-muted-surface/50 text-muted'
                    }`}
                  >
                    {i + 1}. {s.title}
                  </button>
                ))}
              </div>
              <div
                className="h-1 overflow-hidden rounded-full bg-border sm:h-1.5"
                aria-hidden
              >
                <div
                  className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-300 ease-out"
                  style={{
                    width: `${((step + 1) / APPLY_STEPS.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-8">
          {localError ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{localError}</span>
            </p>
          ) : null}

          {mutation.isError ? (
            <QueryErrorState
              className="mt-5"
              title="Could not submit application"
              error={mutation.error}
              onRetry={() => mutation.reset()}
              retryLabel="Dismiss"
            />
          ) : null}

          <form noValidate onSubmit={onSubmit} className="mt-6 space-y-6">
            {step === 0 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Application
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Full name <span className="text-danger">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Neha Verma"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Mail <span className="text-danger">*</span>
                  </label>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="you+job445+20260422@example.com (unique per application)"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Phone <span className="text-danger">*</span>
                  </label>
                  <Input
                    type="tel"
                    autoComplete="tel"
                    placeholder="e.g. 9123456780"
                    required
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
            </section>
            ) : null}

            {step === 1 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Profile
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Preferred name <span className="text-danger">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Neha"
                    autoComplete="nickname"
                    required
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Current city <span className="text-danger">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Pune"
                    autoComplete="address-level2"
                    required
                    value={currentCity}
                    onChange={(e) => setCurrentCity(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Relocation status
                  </label>
                  <select
                    value={relocationStatus}
                    onChange={(e) => setRelocationStatus(e.target.value)}
                    className={selectClassName}
                  >
                    <option value="open to relocate">Open to relocate</option>
                    <option value="open to discuss">Open to discuss</option>
                    <option value="willing to relocate">Willing to relocate</option>
                    <option value="not willing to relocate">Not willing to relocate</option>
                    <option value="remote only">Remote only</option>
                    <option value="already in target location">Already in target location</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Gender identity
                  </label>
                  <select
                    value={genderIdentity}
                    onChange={(e) => setGenderIdentity(e.target.value)}
                    className={selectClassName}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    LinkedIn URL <span className="text-danger">*</span>
                  </label>
                  <Input
                    type="url"
                    placeholder="https://www.linkedin.com/in/…"
                    inputMode="url"
                    required
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Portfolio URL
                  </label>
                  <Input
                    type="url"
                    placeholder="https://…"
                    inputMode="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                  />
                </div>
              </div>
            </section>
            ) : null}

            {step === 2 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Resume
              </h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Upload resume
                </label>
                <p className="mb-2 text-xs text-muted">
                  PDF or Word (.pdf, .doc, .docx). Choose an actual file from your device.
                </p>
                <input
                  type="file"
                  name="resume"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                  className={fileInputClassName}
                />
              </div>
            </section>
            ) : null}

            {step === 3 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Professional details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Years of experience <span className="text-danger">*</span>
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={0.5}
                    placeholder="e.g. 5"
                    required
                    value={yearsOfExperience}
                    onChange={(e) => setYearsOfExperience(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Current role <span className="text-danger">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Senior backend engineer"
                    required
                    value={currentRole}
                    onChange={(e) => setCurrentRole(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Highest qualification <span className="text-danger">*</span>
                  </label>
                  <select
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    className={selectClassName}
                    required
                  >
                    <option value="" disabled>
                      Select qualification
                    </option>
                    <option value="B.Tech in Computer Science">B.Tech in Computer Science</option>
                    <option value="High school or equivalent">High school or equivalent</option>
                    <option value="Associate degree">Associate degree</option>
                    <option value={"Bachelor's degree"}>Bachelor&apos;s degree</option>
                    <option value={"Master's degree"}>Master&apos;s degree</option>
                    <option value="Doctorate or professional degree">
                      Doctorate or professional degree
                    </option>
                    <option value="Professional certification">Professional certification</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Notice period <span className="text-danger">*</span>
                  </label>
                  <select
                    value={noticePeriod}
                    onChange={(e) => setNoticePeriod(e.target.value)}
                    className={selectClassName}
                    required
                  >
                    <option value="">Not specified</option>
                    <option value="Immediate">Immediate / available now</option>
                    <option value="15 Days">15 Days</option>
                    <option value="30 Days">30 Days</option>
                    <option value="15 days">15 days</option>
                    <option value="30 days">30 days</option>
                    <option value="60 days">60 days</option>
                    <option value="90 days">90 days</option>
                    <option value="More than 90 days">More than 90 days</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Earliest start date <span className="text-danger">*</span>
                  </label>
                  <Input
                    type="date"
                    required
                    value={earliestStartDate}
                    onChange={(e) => setEarliestStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Future opportunities consent
                  </label>
                  <select
                    value={checkboxFromBoolean(futureOpportunitiesConsent)}
                    onChange={(e) =>
                      setFutureOpportunitiesConsent(e.target.value === 'Yes')
                    }
                    className={selectClassName}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
              </div>
            </section>
            ) : null}

            {step === 4 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Compensation and authorization
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Expected CTC
                  </label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Annual, numbers only"
                    value={expectedCtc}
                    onChange={(e) => setExpectedCtc(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Current CTC
                  </label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Annual, numbers only (0 if none)"
                    value={currentCtc}
                    onChange={(e) => setCurrentCtc(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Work authorization status
                  </label>
                  <select
                    value={checkboxFromBoolean(workAuthStatus)}
                    onChange={(e) => setWorkAuthStatus(e.target.value === 'Yes')}
                    className={selectClassName}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Visa sponsorship needed
                  </label>
                  <select
                    value={checkboxFromBoolean(visaSponsorshipNeeded)}
                    onChange={(e) => setVisaSponsorshipNeeded(e.target.value === 'Yes')}
                    className={selectClassName}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </div>
              </div>
            </section>
            ) : null}

            {step === 5 ? (
            <>
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Compliance
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Disability status
                  </label>
                  <select
                    value={disabilityStatus}
                    onChange={(e) => setDisabilityStatus(e.target.value)}
                    className={selectClassName}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="Prefer not to answer">Prefer not to answer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Veteran status
                  </label>
                  <select
                    value={veteranStatus}
                    onChange={(e) => setVeteranStatus(e.target.value)}
                    className={selectClassName}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="Prefer not to answer">Prefer not to answer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Has relative in organization
                  </label>
                  <select
                    value={checkboxFromBoolean(hasRelative)}
                    onChange={(e) => setHasRelative(e.target.value === 'Yes')}
                    className={selectClassName}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Relative details
                  </label>
                  <Input
                    placeholder="Required if you answered Yes above"
                    value={relativeDetails}
                    disabled={!hasRelative}
                    onChange={(e) => setRelativeDetails(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Has non-compete
                  </label>
                  <select
                    value={checkboxFromBoolean(hasNonCompete)}
                    onChange={(e) => setHasNonCompete(e.target.value === 'Yes')}
                    className={selectClassName}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Non-compete details
                  </label>
                  <Input
                    placeholder="Required if you answered Yes above"
                    value={nonCompeteDetails}
                    disabled={!hasNonCompete}
                    onChange={(e) => setNonCompeteDetails(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Other conflict
                  </label>
                  <select
                    value={checkboxFromBoolean(otherConflict)}
                    onChange={(e) => setOtherConflict(e.target.value === 'Yes')}
                    className={selectClassName}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Other conflict details
                  </label>
                  <Input
                    placeholder="Required if you answered Yes above"
                    value={otherConflictDetails}
                    disabled={!otherConflict}
                    onChange={(e) => setOtherConflictDetails(e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className={sectionCardClass}>
              <div className="flex items-center justify-between">
                <h2 className={sectionTitleClass}>
                  Skills
                </h2>
                {!hasJobSkills ? (
                  <Button variant="outline" onClick={addSkill} className="gap-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    Add skill
                  </Button>
                ) : null}
              </div>
              {hasJobSkills ? (
                <p className="text-xs text-muted">
                  Required skills are auto-loaded from this job. Select your proficiency level for
                  each skill.
                </p>
              ) : null}
              <div className="space-y-3">
                {skills.map((skill, index) => (
                  <div
                    key={skill.id}
                    className="grid gap-3 rounded-xl border border-border bg-muted-surface/60 p-3 sm:grid-cols-[1.5fr_1fr_auto]"
                  >
                    {hasJobSkills ? (
                      <div className="flex min-h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-medium text-foreground">
                        {skill.skill_name}
                      </div>
                    ) : (
                      <Input
                        placeholder="e.g. Python, stakeholder management"
                        value={skill.skill_name}
                        onChange={(e) =>
                          updateSkill(index, { skill_name: e.target.value })
                        }
                      />
                    )}
                    <select
                      value={skill.proficiency_level}
                      onChange={(e) =>
                        updateSkill(index, {
                          proficiency_level: e.target.value,
                        })
                      }
                      className={selectClassName}
                      aria-label="Proficiency level"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="Expert">Expert</option>
                    </select>
                    <button
                      type="button"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted hover:bg-danger-soft hover:text-danger"
                      onClick={() => removeSkill(index)}
                      disabled={skills.length <= 1 || hasJobSkills}
                      aria-label="Remove skill"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
            </>
            ) : null}

            {step === 6 ? (
            <section className={sectionCardClass}>
              <h2 className={sectionTitleClass}>
                Review and submit
              </h2>
              <dl className="grid gap-3 rounded-xl border border-border bg-muted-surface/60 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Name
                  </dt>
                  <dd className="mt-0.5 text-foreground">{fullName.trim() || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Mail
                  </dt>
                  <dd className="mt-0.5 break-all text-foreground">{email.trim() || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Phone
                  </dt>
                  <dd className="mt-0.5 text-foreground">{phone.trim() || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Preferred name
                  </dt>
                  <dd className="mt-0.5 text-foreground">{preferredName.trim() || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Current city
                  </dt>
                  <dd className="mt-0.5 text-foreground">{currentCity.trim() || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Current role
                  </dt>
                  <dd className="mt-0.5 text-foreground">{currentRole.trim() || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Resume
                  </dt>
                  <dd className="mt-0.5 text-foreground">
                    {resumeFile?.name ?? '—'}
                  </dd>
                </div>
              </dl>
              <div className="space-y-2 rounded-xl border border-border bg-muted-surface/70 p-4">
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={dataProcessingConsent}
                    onChange={(e) => setDataProcessingConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border"
                  />
                  I consent to data processing.
                </label>
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={accuracyDeclaration}
                    onChange={(e) => setAccuracyDeclaration(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border"
                  />
                  I declare the provided information is accurate.
                </label>
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={privacyNoticeSeen}
                    onChange={(e) => setPrivacyNoticeSeen(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border"
                  />
                  I have read and understood the privacy notice.
                </label>
              </div>
            </section>
            ) : null}

            <div
              className={`flex flex-wrap items-center gap-3 border-t border-border pt-5 ${
                step === 0 ? 'justify-end' : 'justify-between'
              }`}
            >
              {step > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goPrevious}
                  disabled={mutation.isPending}
                  className="gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </Button>
              ) : null}
              {step < LAST_STEP_INDEX ? (
                <Button
                  type="button"
                  className="min-w-[160px]"
                  onClick={goNext}
                  disabled={mutation.isPending}
                >
                  Continue
                </Button>
              ) : (
                <Button
                  type="submit"
                  className="min-w-[180px]"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? 'Submitting…' : 'Submit application'}
                </Button>
              )}
            </div>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
}
