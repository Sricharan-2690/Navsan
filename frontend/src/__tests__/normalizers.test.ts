import { describe, expect, it } from 'vitest';
import { normalizeJobApplicantsResponse, normalizeJobsResponse } from '@/features/jobs/services/jobNormalizers';
import { normalizeApplicationReport } from '@/features/candidates/services/candidateNormalizers';
import { isAbsoluteHttpUrl } from '@/shared/lib/url-guards';

describe('API response normalization', () => {
  it('maps jobs into stable frontend domain types', () => {
    const jobs = normalizeJobsResponse({
      jobs: [
        {
          id: 'job-1',
          title: 'Frontend Engineer',
          status: 'active',
          department: 'Engineering',
          location: 'Bengaluru',
          match_threshold: 72,
          applied_count: 4,
          evaluated_count: 1,
          pending_candidates_count: 3,
          salary_range: {
            min: 120000,
            max: 180000,
            currency: 'USD',
          },
          job_metadata: {
            core_skills: ['React', 'TypeScript'],
          },
        },
      ],
    });

    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: 'job-1',
      status: 'open',
      matchThreshold: 72,
      salaryRange: { min: 120000, max: 180000, currency: 'USD', period: null },
      coreSkills: ['React', 'TypeScript'],
      pendingCandidatesCount: 3,
    });
  });

  it('maps backend closed and paused statuses for roles list display', () => {
    const jobs = normalizeJobsResponse({
      jobs: [
        {
          id: 'job-closed',
          title: 'Archived',
          status: 'closed',
          department: 'Eng',
          location: 'Remote',
          job_metadata: {},
        },
        {
          id: 'job-paused',
          title: 'Hold',
          status: 'paused',
          department: 'Eng',
          location: 'Remote',
          job_metadata: {},
        },
      ],
    });
    expect(jobs.find((j) => j.id === 'job-closed')?.status).toBe('closed');
    expect(jobs.find((j) => j.id === 'job-paused')?.status).toBe('paused');
  });

  it('maps application reports with agent traceability', () => {
    const report = normalizeApplicationReport({
      application: {
        id: 'app-1',
        status: 'review_ready',
        stage1_score: 81,
        stage1_diagnostics: {
          gate_reason: 'Matched enough role-critical skills',
          matched_skills: ['React', 'TypeScript'],
          missing_skills: ['AWS'],
          threshold: 70,
        },
      },
      candidate: {
        id: 'candidate-1',
        name: 'Asha Rao',
        email: 'asha@example.com',
      },
      stage2_output: {
        ai_reports: {
          id: 'report-1',
          overall_score: 86,
          confidence_level: 'high',
          combined_report: { summary: 'Strong React depth.' },
        },
        ai_agent_results: [
          {
            id: 'agent-1',
            agent_name: 'skills_assessor',
            score: 88,
            confidence_score: 91,
            reasoning_chain: 'Matched deep project evidence.',
            result: { details: 'Evidence-based match' },
            llm_metadata: { provider: 'anthropic' },
          },
        ],
      },
    });

    expect(report.applicationId).toBe('app-1');
    expect(report.stage1Diagnostics).toMatchObject({
      gateReason: 'Matched enough role-critical skills',
      matchedSkills: ['React', 'TypeScript'],
      missingSkills: ['AWS'],
      threshold: 70,
    });
    expect(report.aiReport?.overallScore).toBe(86);
    expect(report.aiReport?.agentResults[0]).toMatchObject({
      agentName: 'Skills Assessor',
      score: 88,
      confidenceScore: 91,
    });
  });

  it('does not infer applicant status from a hardcoded threshold', () => {
    const applicants = normalizeJobApplicantsResponse(
      {
        candidates: [
          {
            application_id: 'app-low-score',
            name: 'Low Score Candidate',
            email: 'candidate@example.com',
            stage1_score: 50,
            stage: 1,
          },
          {
            application_id: 'app-diagnostics',
            name: 'Diagnostics Candidate',
            email: 'diagnostics@example.com',
            stage1_score: 50,
            stage1_diagnostics: {
              outcome: 'awaiting_audio',
              threshold: 45,
            },
          },
        ],
      },
      'job-1',
    );

    expect(applicants[0].status).toBe('submitted');
    expect(applicants[1].status).toBe('awaiting_audio');
  });

  it('maps signed resume_blob_url from the API into resumeUrl (positive)', () => {
    const signedResume =
      'https://devtbstorage.blob.core.windows.net/talentbridge/tenant/job/resume/file.pdf?sv=2022-11-02&sig=abc';
    const report = normalizeApplicationReport({
      application: {
        id: '66666666-6666-6666-6666-666666666669',
        status: 'review_ready',
        resume_blob_url: signedResume,
      },
    });

    expect(report.resumeUrl).toBe(signedResume);
    expect(isAbsoluteHttpUrl(report.resumeUrl)).toBe(true);
  });

  it('maps legacy placeholder resume_blob_url without coercing it into a navigable link (negative)', () => {
    const report = normalizeApplicationReport({
      application: {
        id: '66666666-6666-6666-6666-666666666669',
        status: 'awaiting_audio',
        resume_blob_url: 'blob_url_9',
      },
    });

    expect(report.resumeUrl).toBe('blob_url_9');
    expect(isAbsoluteHttpUrl(report.resumeUrl)).toBe(false);
  });

  it('leaves resumeUrl null when resume_blob_url is absent (neutral)', () => {
    const report = normalizeApplicationReport({
      application: {
        id: '66666666-6666-6666-6666-666666666661',
        status: 'screening',
      },
    });

    expect(report.resumeUrl).toBeNull();
  });
});
