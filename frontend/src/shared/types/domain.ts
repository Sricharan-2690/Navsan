export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type TenantBranding = {
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  websiteUrl?: string | null;
  linkedinUrl?: string | null;
};

export type Tenant = {
  id: string;
  name: string;
  subdomain: string;
  branding: TenantBranding;
};

export type JobStatus = 'open' | 'paused' | 'closed' | 'draft';

export type Job = {
  id: string;
  title: string;
  department: string;
  location: string;
  status: JobStatus;
  description: string;
  requirements?: string;
  matchThreshold?: number;
  createdAt?: string;
  openingDate?: string;
  closingDate?: string;
  workType?: string;
  employmentType?: string;
  requiredExperienceYears?: string;
  salaryRange?: {
    min?: number | null;
    max?: number | null;
    currency?: string | null;
    period?: string | null;
  } | null;
  coreSkills: string[];
  appliedCount: number;
  evaluatedCount: number;
  pendingCandidatesCount: number;
};

export type Stage1Diagnostics = {
  score?: number | null;
  threshold?: number | null;
  outcome?: string | null;
  description?: string | null;
  gateDecision?: string | null;
  gateReason?: string | null;
  riskScore?: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  processingTimeMs?: number | null;
};

export type JobApplicant = {
  id: string;
  applicationId: string;
  candidateId?: string;
  jobId: string;
  name: string;
  email: string;
  phone?: string;
  status: string;
  stage?: number;
  stage1Score?: number | null;
  stage1Diagnostics?: Stage1Diagnostics | null;
  overallScore?: number | null;
  appliedAt?: string;
};

export type CandidateSummary = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  location?: string;
  headline?: string;
  yearsExperience?: number;
};

export type AgentResult = {
  id: string;
  agentName: string;
  agentVersion?: string;
  score?: number | null;
  confidenceScore?: number | null;
  reasoningChain?: string | null;
  result: Record<string, unknown>;
  llmMetadata?: Record<string, unknown> | null;
  processingTimeMs?: number | null;
};

export type AiReport = {
  id: string;
  overallScore?: number | null;
  confidenceLevel?: string | null;
  summary: string;
  combinedReport: Record<string, unknown>;
  agentResults: AgentResult[];
  processingTimeMs?: number | null;
  llmProvider?: string | null;
  createdAt?: string | null;
};

export type ApplicationReport = {
  applicationId: string;
  status: string;
  stage?: number;
  stage1Score?: number | null;
  stage1Diagnostics?: Stage1Diagnostics | null;
  candidate: CandidateSummary | null;
  job: Job | null;
  aiReport: AiReport | null;
  transcript?: unknown;
  resumeUrl?: string | null;
  submittedAt?: string | null;
  updatedAt?: string | null;
  formData?: Record<string, unknown> | null;
  recruiterNotes?: string | null;
};

export type RecruiterActionType =
  | 'shortlisted'
  | 'technical_interview'
  | 'hr_round'
  | 'offer'
  | 'selected'
  | 'rejected'
  | 'escalate_to_hm';

export type RecruiterAction = {
  action: RecruiterActionType;
  reason?: string;
};
