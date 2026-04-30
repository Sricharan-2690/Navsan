export type Candidate = {
  id: string;
  fullName: string;
  headline: string;
  location: string;
  yearsExperience: number;
};

/**
 * Payload for `POST /v1/candidates` (public upsert). Extend when backend
 * schema is finalized.
 */
export type CandidateUpsertPayload = {
  id?: string;
  fullName: string;
  email: string;
  headline?: string;
  location?: string;
  yearsExperience?: number;
};

export type ApplicantCardStatus = 'active_now' | 'under_review';

export type JobApplicant = {
  /** Route id: prefer `application_id` from the API when present (see job pipeline). */
  id: string;
  applicationId?: string;
  candidateId?: string;
  jobId: string;
  fullName: string;
  roleTitle: string;
  yearsExperience: number;
  cardStatus: ApplicantCardStatus;
  skills: string[];
  overallMatch: number;
  communicationScore: number;
  email?: string;
  phone?: string;
  appliedAt?: string;
  /** Raw `status` from API (e.g. `review_ready`). */
  pipelineStatus?: string;
  /** Pipeline stage from API when present. */
  stage?: number;
  /** Candidate location (city/state). */
  location?: string;
};

export type TopicScore = {
  label: string;
  score: number;
  max: number;
};

export type AiEvaluation = {
  overallScore: number;
  decision: 'strong_hire' | 'review' | 'pass';
  skillAssessment: string;
  consistencySummary: string;
  potentialFlags: string;
  areasToProbe: string[];
  riskPoints: string[];
  careerProgression: string;
  topicDepth: TopicScore[];
  communicationProfile: string;
};

export type ApplicationAgentResult = {
  id: string;
  agentName: string;
  score: number;
  maxScore: number;
  details: string;
};

export type ApplicationReportMeta = {
  processingTimeMs: number;
  llmProvider: string;
  createdAt: string;
};

/** `ai_report` block from `GET /v1/applications/:id` (when present). */
export type ApplicationAiReportSummary = {
  reportId: string;
  applicationId: string;
  overallScore: number;
  confidenceLevel: string;
  /** Headline for quick scan (e.g. `combined_report.summary`) */
  summary: string;
  /**
   * Dimension / agent cards for high-level read (excludes the synthetic `overall`
   * row when the API provides one, so averages stay meaningful).\
   */
  agentResults: ApplicationAgentResult[];
  /**
   * Full agent_result rows including `overall` — used for the detailed report
   * section. Same shape as the API, normalized to labels/scores.
   */
  allAgentResults: ApplicationAgentResult[];
  /** `combined_report` fields other than `summary` (e.g. future extra keys) */
  combinedReportSupplement: Record<string, unknown>;
  reportMeta: ApplicationReportMeta;
};

// ---------------------------------------------------------------------------
// Real API shapes from GET /v1/applications/:id
// ---------------------------------------------------------------------------

/** Skill from `application.skills[]` */
export type ApplicationSkill = {
  skill_name: string;
  proficiency_level: string;
};

/** One entry in `stage1_output.non_sensitive_data.experience[]` */
export type Stage1Experience = {
  start: string;
  end: string;
  title: string;
  company: string;
  highlights: string[];
};

/** One entry in `stage1_output.non_sensitive_data.projects[]` */
export type Stage1Project = {
  name: string;
  description: string;
};

/** One entry in `stage1_output.non_sensitive_data.education[]` */
export type Stage1Education = {
  year: number;
  degree: string;
  institution: string;
};

/** Primary + secondary skill lists from `stage1_output.non_sensitive_data.skills` */
export type Stage1SkillSet = {
  primary: string[];
  secondary: string[];
};

/** One Q&A entry from `questions_and_transcript.questions[]` */
export type InterviewQandA = {
  qid: string;
  question: string;
  answer: string;
  difficulty: string;
};

/** One agent result from stage2_output */
export type Stage2AgentResult = {
  id: string;
  agentName: string;
  score: number;
  maxScore: number;
  details: string;
};

/** Normalised stage2_output block (null when stage 2 not yet complete) */
export type Stage2Output = {
  overallScore: number;
  summary: string;
  decision?: string;
  agentResults: Stage2AgentResult[];
  strengths?: string[];
  missingSkills?: string[];
  focusAreas?: Array<{ area: string; reason: string }>;
  suggestedQuestions?: Array<{ purpose: string; question: string }>;
  gateRejection?: {
    reason: string;
    reasonDetail: string;
    rejectedAtGate: boolean;
  };
  roleFit?: string;
  recommendation?: string;
  jdMatchScore?: number;
  signalQuality?: {
    overallSignalStrength: string;
    lowSignalFlags: string[];
    resumeCompleteness?: string;
    transcriptWordCount?: number;
  };
  concerns?: string[];
  coreSkillAnalysis?: Array<{
    skill: string;
    status: string;
    remarks: string;
    proficiency: string;
    evidence?: Array<{ text: string; source: string; confidence: string }>;
  }>;
  riskValidationQuestions?: Array<{
    question: string;
    related_risk: string;
  }>;
  derivationNote?: string;
  careerProgression?: {
    summary: string;
    trajectory: string;
    trajectoryRisk: string;
    relevantYears: number;
    totalYears: number;
    seniorityMatch: string;
  };
};

/** When the profile is loaded from an application, use for role context + 30s scan UI. */
export type ApplicationProfileContext = {
  applicationId: string;
  jobId: string;
  jobTitle: string;
  status: string;
  stage: number;
  stage1Score: number;
  submittedAt: string;
  resumeUrl?: string;
  audioUrl?: string;
  aiReport?: ApplicationAiReportSummary;

  // ---- Fields from real API response ----
  /** application.current_role */
  currentRole?: string;
  /** application.years_of_experience */
  yearsOfExperience?: number;
  /** application.notice_period */
  noticePeriod?: string;
  /** application.expected_ctc (parsed to number) */
  expectedCtc?: number;
  /** application.current_ctc (parsed to number) */
  currentCtc?: number;
  /** application.work_auth_status */
  workAuthStatus?: boolean;

  /** candidate.current_city */
  currentCity?: string;
  /** candidate.relocation_status */
  relocationStatus?: string;
  /** candidate.linkedin_url */
  linkedinUrl?: string;
  /** candidate.portfolio_url */
  portfolioUrl?: string;
  /** stage1_output.sensitive_data.links.github */
  githubUrl?: string;

  /** stage1_output.screening_result.description */
  stage1Description?: string;
  /** stage1_output.non_sensitive_data.summary */
  stage1Summary?: string;
  /** stage1_output.non_sensitive_data.metadata.confidence (0–1) */
  stage1Confidence?: number;

  /** stage1_output.non_sensitive_data.skills */
  stage1Skills?: Stage1SkillSet;
  /** application.skills[] — with proficiency levels */
  applicationSkills?: ApplicationSkill[];

  /** stage1_output.non_sensitive_data.experience[] */
  experience?: Stage1Experience[];
  /** stage1_output.non_sensitive_data.projects[] */
  projects?: Stage1Project[];
  /** stage1_output.non_sensitive_data.education[] */
  education?: Stage1Education[];
  /** stage1_output.non_sensitive_data.achievements[] */
  achievements?: string[];
  /** stage1_output.non_sensitive_data.extra_sections.languages */
  languages?: string[];
  /** stage1_output.non_sensitive_data.extra_sections.coursework */
  coursework?: string[];

  /** questions_and_transcript.questions[] */
  questionsAndAnswers?: InterviewQandA[];
  /** Parsed stage2_output — null means stage 2 not yet complete */
  stage2Output?: Stage2Output | null;
};

export type CandidateProfileDetail = Candidate & {
  email: string;
  phone: string;
  title: string;
  shortlisted: boolean;
  confidencePct: number;
  coreSkills: string[];
  evaluation: AiEvaluation;
  /**
   * Populated for `/v1/applications/:id` — enables compact scan layout and job/AI report context.
   * Absent for `/v1/candidates/:id` global profile.
   */
  applicationContext?: ApplicationProfileContext;
};
