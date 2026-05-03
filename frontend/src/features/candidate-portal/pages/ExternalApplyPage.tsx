import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, FileText, Loader2, UploadCloud } from 'lucide-react';
import { CandidateHero } from '@/features/candidate-portal/components/CandidateHero';
import { CandidateField, CandidateInput, CandidateSelect } from '@/features/candidate-portal/components/FormControls';
import {
  fetchPublicJob,
  submitExternalApply,
  validateApplyPayload,
  type ExternalApplyFormDataJson,
  type ExternalApplyPayload,
  type ExternalApplySkill,
} from '@/features/candidate-portal/services/applyApi';
import { Button } from '@/shared/ui/Button';
import { EmptyBlock, ErrorBlock } from '@/shared/ui/StateBlock';
import { formatDate } from '@/shared/lib/format';
import { useTenant } from '@/features/tenant/TenantContext';
import { cn } from '@/shared/ui/cn';

type ApplyStep = 'contact' | 'profile' | 'resume' | 'details' | 'consent' | 'review';

const steps: Array<{ id: ApplyStep; label: string; hint: string }> = [
  { id: 'contact', label: 'Contact', hint: 'How the team reaches you' },
  { id: 'profile', label: 'Profile', hint: 'Location and links' },
  { id: 'resume', label: 'Resume', hint: 'Upload your CV' },
  { id: 'details', label: 'Experience', hint: 'Role and availability' },
  { id: 'consent', label: 'Consent', hint: 'Privacy and declarations' },
  { id: 'review', label: 'Review', hint: 'Confirm and submit' },
];

const NOTICE_VERSION = '1.0';

function isValidUrl(value: string): boolean {
  if (!value.trim()) return true;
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

function newSkill(skillName = ''): ExternalApplySkill {
  return { skill_name: skillName, proficiency_level: 'Intermediate' };
}

export function ExternalApplyPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { tenant } = useTenant();
  const resolvedJobId = jobId?.trim() ?? '';
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submittedApplicationId, setSubmittedApplicationId] = useState<string | null>(null);
  const hydratedSkillSignature = useRef('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [currentCity, setCurrentCity] = useState('');
  const [relocationStatus, setRelocationStatus] = useState('open to discuss');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [resume, setResume] = useState<File | null>(null);
  const [yearsExperience, setYearsExperience] = useState('');
  const [currentRole, setCurrentRole] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [earliestStartDate, setEarliestStartDate] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [workAuthStatus, setWorkAuthStatus] = useState(true);
  const [visaSponsorshipNeeded, setVisaSponsorshipNeeded] = useState(false);
  const [futureOpportunitiesConsent, setFutureOpportunitiesConsent] = useState(false);
  const [dataProcessingConsent, setDataProcessingConsent] = useState(false);
  const [accuracyDeclaration, setAccuracyDeclaration] = useState(false);
  const [privacyNoticeSeen, setPrivacyNoticeSeen] = useState(false);
  const [skills, setSkills] = useState<ExternalApplySkill[]>([newSkill()]);

  const jobQuery = useQuery({
    queryKey: ['public-job', resolvedJobId],
    queryFn: () => fetchPublicJob(resolvedJobId),
    enabled: Boolean(resolvedJobId),
    retry: false,
  });

  const jobSkills = useMemo(() => jobQuery.data?.coreSkills ?? [], [jobQuery.data?.coreSkills]);
  const skillSignature = jobSkills.join('|');

  useEffect(() => {
    if (!skillSignature || hydratedSkillSignature.current === skillSignature) return;
    setSkills(jobSkills.map(newSkill));
    hydratedSkillSignature.current = skillSignature;
  }, [jobSkills, skillSignature]);

  const mutation = useMutation({
    mutationFn: submitExternalApply,
    onSuccess: (result) => {
      setSubmittedApplicationId(result.applicationId ?? null);
    },
  });

  function formData(): ExternalApplyFormDataJson {
    return {
      preferred_name: preferredName.trim(),
      current_city: currentCity.trim(),
      relocation_status: relocationStatus,
      linkedin_url: linkedinUrl.trim(),
      portfolio_url: portfolioUrl.trim(),
      future_opportunities_consent: futureOpportunitiesConsent,
      years_of_experience: Number.parseFloat(yearsExperience) || 0,
      current_role: currentRole.trim(),
      highest_qualification: highestQualification.trim(),
      notice_period: noticePeriod,
      earliest_start_date: earliestStartDate || undefined,
      expected_ctc: Number.parseFloat(expectedCtc) || 0,
      current_ctc: Number.parseFloat(currentCtc) || 0,
      work_auth_status: workAuthStatus,
      visa_sponsorship_needed: visaSponsorshipNeeded,
      has_relative: false,
      has_non_compete: false,
      other_conflict: false,
      skills: skills.filter((skill) => skill.skill_name.trim()),
      data_processing_consent: dataProcessingConsent,
      accuracy_declaration: accuracyDeclaration,
      privacy_notice_seen: privacyNoticeSeen,
      privacy_notice_version: NOTICE_VERSION,
      privacy_notice_seen_at: new Date().toISOString(),
    };
  }

  function payload(): ExternalApplyPayload | null {
    if (!resume) return null;
    return {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      job_id: resolvedJobId,
      recaptcha_token: import.meta.env.VITE_APPLY_RECAPTCHA_TOKEN?.trim() || 'test_token',
      resume,
      form_data: formData(),
    };
  }

  function validateStep(target: ApplyStep): string | null {
    if (target === 'contact') {
      if (!name.trim()) return 'Please enter your full name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Please enter a valid email address.';
      if (!isLikelyPhone(phone)) return 'Please enter a valid phone number.';
    }
    if (target === 'profile') {
      if (!preferredName.trim()) return 'Please enter your preferred name.';
      if (!currentCity.trim()) return 'Please enter your current city.';
      if (!linkedinUrl.trim() || !isValidUrl(linkedinUrl) || !/linkedin\.com/i.test(linkedinUrl)) {
        return 'Please enter a valid LinkedIn profile URL.';
      }
      if (portfolioUrl.trim() && !isValidUrl(portfolioUrl)) return 'Please enter a valid portfolio URL or leave it blank.';
    }
    if (target === 'resume' && (!resume || resume.size === 0)) return 'Please upload your resume.';
    if (target === 'details') {
      if (!yearsExperience.trim() || Number.parseFloat(yearsExperience) < 0) return 'Please enter valid years of experience.';
      if (!currentRole.trim()) return 'Please enter your current role.';
      if (!highestQualification.trim()) return 'Please select your highest qualification.';
      if (!noticePeriod.trim()) return 'Please select your notice period.';
      if (!earliestStartDate.trim()) return 'Please select your earliest start date.';
    }
    if (target === 'consent' && (!dataProcessingConsent || !accuracyDeclaration || !privacyNoticeSeen)) {
      return 'Please confirm all required consent declarations.';
    }
    return null;
  }

  function validateBefore(targetIndex: number): boolean {
    for (let index = 0; index < targetIndex; index += 1) {
      const message = validateStep(steps[index].id);
      if (message) {
        setStepIndex(index);
        setError(message);
        return false;
      }
    }
    return true;
  }

  function goNext() {
    const message = validateStep(steps[stepIndex].id);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStepIndex((index) => Math.min(index + 1, steps.length - 1));
  }

  function submit() {
    if (!resolvedJobId) {
      setError('Missing job id. Please use the apply link shared by the hiring team.');
      return;
    }
    if (jobQuery.data?.status === 'closed') {
      setError('This role is closed to new applications.');
      return;
    }
    if (!validateBefore(steps.length - 1)) return;
    const nextPayload = payload();
    if (!nextPayload) {
      setError('Please upload your resume.');
      setStepIndex(2);
      return;
    }
    const validation = validateApplyPayload(nextPayload);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    mutation.mutate(nextPayload);
  }

  if (submittedApplicationId || mutation.isSuccess) {
    return (
      <main className="min-h-screen bg-background">
        <CandidateHero
          description="Your application has been received securely. The hiring team will contact you if the role is a strong match."
          eyebrow={`${tenant?.name ?? 'Careers'} application`}
          title="Application received"
          meta={submittedApplicationId ? (
            <Link className="inline-flex rounded-md border border-white/20 bg-white/10 px-3 py-2 text-sm font-medium text-white" to={`/applications/${submittedApplicationId}/status`}>
              Track application status
            </Link>
          ) : null}
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <CandidateHero
        description="Complete the steps below with accurate information. Your data is handled confidentially and reviewed by people, with AI used only to support assessment."
        eyebrow={`${tenant?.name ?? 'Careers'} application`}
        title={jobQuery.data?.title ?? 'Apply for this role'}
        meta={jobQuery.data ? (
          <div className="flex flex-wrap gap-2 text-sm text-slate-200">
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-1">{jobQuery.data.department}</span>
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-1">{jobQuery.data.workType ?? jobQuery.data.location}</span>
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-1">Closes {formatDate(jobQuery.data.closingDate)}</span>
          </div>
        ) : null}
      />

      {jobQuery.data?.status === 'closed' ? (
        <section className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 pb-14 sm:px-6">
          <div className="rounded-md border border-line bg-surface p-6 shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)]">
            <EmptyBlock
              title="This role is closed"
              detail="The hiring team is no longer accepting new applications for this opening."
            />
          </div>
        </section>
      ) : null}

      {jobQuery.data?.status !== 'closed' ? (
      <section className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 pb-14 sm:px-6">
        <div className="overflow-hidden rounded-md border border-line bg-surface shadow-[0_22px_55px_-14px_rgba(15,23,42,0.24)]">
          <div className="border-b border-line bg-raised px-5 py-5 sm:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-ink">Application form</h2>
                <p className="mt-1 text-sm text-muted">Required fields are marked with <span className="text-bad">*</span></p>
              </div>
              <p className="text-sm font-medium text-muted">Step {stepIndex + 1} / {steps.length}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {steps.map((item, index) => (
                <button
                  className={cn(
                    'rounded-md border px-2.5 py-1.5 text-xs font-medium transition',
                    index === stepIndex && 'border-accent bg-accent text-accent-ink',
                    index < stepIndex && 'border-line bg-white text-ink hover:bg-accent-soft',
                    index > stepIndex && 'cursor-not-allowed border-line bg-surface text-muted',
                  )}
                  disabled={index > stepIndex}
                  key={item.id}
                  onClick={() => {
                    if (index <= stepIndex) {
                      setError(null);
                      setStepIndex(index);
                    }
                  }}
                  type="button"
                >
                  {index + 1}. {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 sm:p-8">
            {jobQuery.isError ? <div className="mb-4"><ErrorBlock message={jobQuery.error.message} onRetry={() => void jobQuery.refetch()} /></div> : null}
            {jobQuery.isLoading ? (
              <div className="mb-4 flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading role details
              </div>
            ) : null}
            {error ? (
              <p className="mb-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-warn">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            ) : null}
            {mutation.isError ? <div className="mb-4"><ErrorBlock message={mutation.error.message} /></div> : null}

            {steps[stepIndex].id === 'contact' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <CandidateField label="Full name" required>
                  <CandidateInput autoComplete="name" onChange={(event) => setName(event.target.value)} placeholder="Neha Verma" value={name} />
                </CandidateField>
                <CandidateField label="Email" required>
                  <CandidateInput autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" type="email" value={email} />
                </CandidateField>
                <CandidateField label="Phone" required>
                  <CandidateInput autoComplete="tel" inputMode="tel" onChange={(event) => setPhone(event.target.value)} placeholder="9123456780" value={phone} />
                </CandidateField>
              </div>
            ) : null}

            {steps[stepIndex].id === 'profile' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <CandidateField label="Preferred name" required>
                  <CandidateInput onChange={(event) => setPreferredName(event.target.value)} placeholder="Neha" value={preferredName} />
                </CandidateField>
                <CandidateField label="Current city" required>
                  <CandidateInput onChange={(event) => setCurrentCity(event.target.value)} placeholder="Pune" value={currentCity} />
                </CandidateField>
                <CandidateField label="Relocation status">
                  <CandidateSelect onChange={(event) => setRelocationStatus(event.target.value)} value={relocationStatus}>
                    <option value="open to discuss">Open to discuss</option>
                    <option value="open to relocate">Open to relocate</option>
                    <option value="remote only">Remote only</option>
                    <option value="not willing to relocate">Not willing to relocate</option>
                  </CandidateSelect>
                </CandidateField>
                <CandidateField label="LinkedIn URL" required>
                  <CandidateInput inputMode="url" onChange={(event) => setLinkedinUrl(event.target.value)} placeholder="https://www.linkedin.com/in/..." type="url" value={linkedinUrl} />
                </CandidateField>
                <CandidateField label="Portfolio URL">
                  <CandidateInput inputMode="url" onChange={(event) => setPortfolioUrl(event.target.value)} placeholder="https://..." type="url" value={portfolioUrl} />
                </CandidateField>
              </div>
            ) : null}

            {steps[stepIndex].id === 'resume' ? (
              <div className="rounded-md border border-dashed border-line bg-raised p-6">
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-accent-soft text-accent-hover">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-ink">Upload resume</h3>
                    <p className="mt-1 text-sm text-muted">PDF only. Maximum 5MB.</p>
                    <input
                      accept=".pdf,application/pdf"
                      className="mt-4 block w-full cursor-pointer rounded-md border border-line bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-accent-hover"
                      onChange={(event) => setResume(event.target.files?.[0] ?? null)}
                      type="file"
                    />
                    {resume ? <p className="mt-2 text-sm font-medium text-ink">{resume.name}</p> : null}
                  </div>
                </div>
              </div>
            ) : null}

            {steps[stepIndex].id === 'details' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <CandidateField label="Years of experience" required>
                  <CandidateInput min={0} onChange={(event) => setYearsExperience(event.target.value)} step={0.5} type="number" value={yearsExperience} />
                </CandidateField>
                <CandidateField label="Current role" required>
                  <CandidateInput onChange={(event) => setCurrentRole(event.target.value)} placeholder="Senior Frontend Engineer" value={currentRole} />
                </CandidateField>
                <CandidateField label="Highest qualification" required>
                  <CandidateSelect onChange={(event) => setHighestQualification(event.target.value)} value={highestQualification}>
                    <option value="">Select qualification</option>
                    <option value="Bachelor's degree">Bachelor's degree</option>
                    <option value="Master's degree">Master's degree</option>
                    <option value="Professional certification">Professional certification</option>
                    <option value="Other">Other</option>
                  </CandidateSelect>
                </CandidateField>
                <CandidateField label="Notice period" required>
                  <CandidateSelect onChange={(event) => setNoticePeriod(event.target.value)} value={noticePeriod}>
                    <option value="">Select notice period</option>
                    <option value="Immediate">Immediate</option>
                    <option value="15 days">15 days</option>
                    <option value="30 days">30 days</option>
                    <option value="60 days">60 days</option>
                    <option value="90 days">90 days</option>
                  </CandidateSelect>
                </CandidateField>
                <CandidateField label="Earliest start date" required>
                  <CandidateInput onChange={(event) => setEarliestStartDate(event.target.value)} type="date" value={earliestStartDate} />
                </CandidateField>
                <CandidateField label="Expected CTC">
                  <CandidateInput min={0} onChange={(event) => setExpectedCtc(event.target.value)} placeholder="Annual amount" type="number" value={expectedCtc} />
                </CandidateField>
                <CandidateField label="Current CTC">
                  <CandidateInput min={0} onChange={(event) => setCurrentCtc(event.target.value)} placeholder="Annual amount" type="number" value={currentCtc} />
                </CandidateField>
                <CandidateField label="Work authorization">
                  <CandidateSelect onChange={(event) => setWorkAuthStatus(event.target.value === 'yes')} value={workAuthStatus ? 'yes' : 'no'}>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </CandidateSelect>
                </CandidateField>
                <CandidateField label="Visa sponsorship needed">
                  <CandidateSelect onChange={(event) => setVisaSponsorshipNeeded(event.target.value === 'yes')} value={visaSponsorshipNeeded ? 'yes' : 'no'}>
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </CandidateSelect>
                </CandidateField>
                <div className="sm:col-span-2">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Skills</p>
                  <div className="space-y-2">
                    {skills.map((skill, index) => (
                      <div className="grid gap-2 sm:grid-cols-[1fr_180px]" key={`${skill.skill_name}-${index}`}>
                        <CandidateInput
                          onChange={(event) => setSkills((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, skill_name: event.target.value } : item))}
                          placeholder="React"
                          value={skill.skill_name}
                        />
                        <CandidateSelect
                          onChange={(event) => setSkills((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, proficiency_level: event.target.value } : item))}
                          value={skill.proficiency_level}
                        >
                          <option>Beginner</option>
                          <option>Intermediate</option>
                          <option>Advanced</option>
                          <option>Expert</option>
                        </CandidateSelect>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {steps[stepIndex].id === 'consent' ? (
              <div className="space-y-5">
                <div className="rounded-md border border-line bg-raised p-5">
                  <h3 className="font-semibold text-ink">Privacy notice</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    {tenant?.name ?? 'The hiring company'} is the Data Fiduciary for this application. Talent Bridge processes your data on their behalf for resume screening, candidate assessment, and hiring workflow support. AI may assist the review, but hiring decisions are made by people.
                  </p>
                  <p className="mt-2 text-xs text-muted">Notice version {NOTICE_VERSION}. Candidate data is retained according to the hiring company's retention policy.</p>
                </div>
                <label className="flex items-start gap-3 text-sm text-ink">
                  <input checked={dataProcessingConsent} className="mt-0.5 h-4 w-4" onChange={(event) => setDataProcessingConsent(event.target.checked)} type="checkbox" />
                  I consent to processing my application data for this role.
                </label>
                <label className="flex items-start gap-3 text-sm text-ink">
                  <input checked={accuracyDeclaration} className="mt-0.5 h-4 w-4" onChange={(event) => setAccuracyDeclaration(event.target.checked)} type="checkbox" />
                  I confirm the information I provided is accurate.
                </label>
                <label className="flex items-start gap-3 text-sm text-ink">
                  <input checked={privacyNoticeSeen} className="mt-0.5 h-4 w-4" onChange={(event) => setPrivacyNoticeSeen(event.target.checked)} type="checkbox" />
                  I have read and understood the privacy notice.
                </label>
                <label className="flex items-start gap-3 text-sm text-ink">
                  <input checked={futureOpportunitiesConsent} className="mt-0.5 h-4 w-4" onChange={(event) => setFutureOpportunitiesConsent(event.target.checked)} type="checkbox" />
                  I may be contacted about future roles.
                </label>
              </div>
            ) : null}

            {steps[stepIndex].id === 'review' ? (
              <div className="space-y-5">
                <div className="flex items-start gap-3 rounded-md border border-line bg-raised p-4">
                  <FileText className="mt-0.5 h-5 w-5 text-accent-hover" />
                  <div>
                    <h3 className="font-semibold text-ink">Ready to submit</h3>
                    <p className="mt-1 text-sm text-muted">Please confirm your details before sending this application.</p>
                  </div>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-semibold uppercase text-muted">Name</dt><dd className="mt-1">{name || '-'}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-muted">Email</dt><dd className="mt-1 break-all">{email || '-'}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-muted">Current role</dt><dd className="mt-1">{currentRole || '-'}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-muted">Resume</dt><dd className="mt-1">{resume?.name ?? '-'}</dd></div>
                </dl>
              </div>
            ) : null}

            <div className={cn('mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5', stepIndex === 0 ? 'justify-end' : 'justify-between')}>
              {stepIndex > 0 ? (
                <Button disabled={mutation.isPending} icon={<ChevronLeft className="h-4 w-4" />} onClick={() => { setError(null); setStepIndex((index) => Math.max(0, index - 1)); }}>
                  Back
                </Button>
              ) : null}
              {stepIndex < steps.length - 1 ? (
                <Button icon={<ChevronRight className="h-4 w-4" />} onClick={goNext} variant="primary">
                  Continue
                </Button>
              ) : (
                <Button disabled={mutation.isPending} icon={mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} onClick={submit} variant="primary">
                  {mutation.isPending ? 'Submitting...' : 'Submit application'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
      ) : null}
    </main>
  );
}
