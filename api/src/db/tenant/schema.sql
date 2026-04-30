-- Talent Bridge: Per-Tenant Database Schema
-- One database per tenant, all tables scoped to that tenant's data.

-- Users within a tenant
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Job listings
CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT,
    department VARCHAR(100),
    location VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active',
    match_threshold INTEGER DEFAULT 60,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    opening_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    closing_date TIMESTAMP WITH TIME ZONE,
    work_type VARCHAR(50),
    employment_type VARCHAR(50),
    required_experience_years NUMERIC(4,2),
    salary_range JSONB,
    skill_requirement_level VARCHAR(20),
    onboarding_training VARCHAR(50),
    core_skills JSONB,
    evaluation_criteria JSONB,
    red_flags JSONB,
    nice_to_have JSONB,
    candidate_expectation TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Candidates (one record per person per tenant, email is unique)
CREATE TABLE IF NOT EXISTS candidates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    consent_flag BOOLEAN NOT NULL DEFAULT FALSE,
    consent_timestamp TIMESTAMP WITH TIME ZONE,
    consent_ip_address INET,
    consent_notice_version VARCHAR(20),
    is_flagged BOOLEAN DEFAULT FALSE,       -- manual flag: duplicate, compliance hold, or review required
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Applications (candidate + job combination)
CREATE TABLE IF NOT EXISTS applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id UUID REFERENCES candidates(id) ON DELETE CASCADE,
    job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted',
    resume_blob_url TEXT,
    audio_blob_url TEXT,
    form_data JSONB,
    stage2_interview_context JSONB,
    stage INTEGER DEFAULT 1,
    stage1_score INTEGER CHECK (stage1_score BETWEEN 0 AND 100),
    is_active BOOLEAN DEFAULT TRUE,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(candidate_id, job_id)
);
-- Status values: submitted, screening, awaiting_audio, processing, review_ready,
--                shortlisted, rejected, next_stage, selected

-- AI consolidated reports
CREATE TABLE IF NOT EXISTS ai_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
    overall_score INTEGER CHECK (overall_score BETWEEN 0 AND 100),
    jd_match_score NUMERIC(5,4),
    risk_score NUMERIC(5,4),
    gate_decision VARCHAR(50),
    pipeline_status VARCHAR(20),
    final_recommendation VARCHAR(50),
    confidence_level VARCHAR(20),
    combined_report JSONB NOT NULL,
    timing_metadata JSONB,
    raw_output JSONB,
    processing_time_ms INTEGER,
    llm_provider VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(application_id)
);

-- Individual AI agent results (with explainability for EU AI Act compliance)
CREATE TABLE IF NOT EXISTS ai_agent_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID REFERENCES ai_reports(id) ON DELETE CASCADE,
    agent_name VARCHAR(50) NOT NULL,
    agent_version VARCHAR(20) DEFAULT '1.0',
    result JSONB NOT NULL,
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    reasoning_chain TEXT,
    confidence_score INTEGER CHECK (confidence_score BETWEEN 0 AND 100),
    llm_metadata JSONB,
    processing_time_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Stage 1 AI Screening Results
CREATE TABLE IF NOT EXISTS ai_screening_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(application_id)
);

-- Parsed Resume Data
CREATE TABLE IF NOT EXISTS resume_parses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
    summary TEXT,
    skills JSONB,
    experience JSONB,
    projects JSONB,
    education JSONB,
    achievements JSONB,
    certifications JSONB,
    publications JSONB,
    extra_sections JSONB,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(application_id)
);

-- Recruiter actions (append-only audit trail)
CREATE TABLE IF NOT EXISTS recruiter_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES applications(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(30) NOT NULL,
    reason TEXT,
    previous_status VARCHAR(30),
    new_status VARCHAR(30),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
-- This table is append-only. No updates or deletes.

-- Notifications log
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_email VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    subject VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending',
    sent_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_candidate_id ON applications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_ai_reports_application_id ON ai_reports(application_id);
CREATE INDEX IF NOT EXISTS idx_ai_agent_results_report_id ON ai_agent_results(report_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_actions_application_id ON recruiter_actions(application_id);
CREATE INDEX IF NOT EXISTS idx_candidates_email ON candidates(email);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

-- Partial indexes for common filtered queries
CREATE INDEX IF NOT EXISTS idx_applications_active ON applications(job_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_candidates_flagged ON candidates(id) WHERE is_flagged = TRUE;

-- Auto-update updated_at on row modification
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_candidates_updated_at
  BEFORE UPDATE ON candidates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_applications_updated_at
  BEFORE UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_resume_parses_updated_at
  BEFORE UPDATE ON resume_parses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON notifications
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
