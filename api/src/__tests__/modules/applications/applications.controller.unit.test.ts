/**
 * @file applications.controller.unit.test.ts
 * @description Unit tests for the applications controller, focusing on candidate submission validation removal.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { submitApplicationController } from '../../../modules/applications/applications.controller.js';
import { submitApplicationService } from '../../../modules/applications/applications.service.js';

// ─────────────────────────────────────────────
//  Mocks
// ─────────────────────────────────────────────

vi.mock('../../../modules/applications/applications.service.js', () => ({
  submitApplicationService: vi.fn().mockResolvedValue({ id: 'app-uuid-123' }),
  listApplicationsService: vi.fn(),
  getApplicationService: vi.fn(),
  submitAudioService: vi.fn(),
}));

vi.mock('../../../modules/jobs/jobs.service.js', () => ({
  formatJobResponse: vi.fn().mockResolvedValue({
    id: 'job-1',
    title: 'Senior Engineer',
    core_skills: ['Go', 'Postgres'],
  }),
}));

vi.mock('../../../utils/blobStorage.js', () => ({
  uploadBlob: vi.fn().mockResolvedValue('https://blob.example.com/resumes/123.pdf'),
}));

vi.mock('../../../modules/candidate/candidate.service.js', () => ({
  createCandidateService: vi.fn().mockResolvedValue({ id: 'candidate-uuid-123' }),
}));

vi.mock('../../../utils/recaptcha.js', () => ({
  verifyRecaptcha: vi.fn().mockResolvedValue(true),
}));

// Mock queues
let mockQueueAddedPayload: any = null;
vi.mock('../../../queue/bullmq.js', () => ({
  resumeScreenQueue: {
    add: vi.fn().mockImplementation((name, payload) => {
      mockQueueAddedPayload = payload;
      return Promise.resolve({ id: 'queue-job-1' });
    }),
  },
  fullAnalysisQueue: { add: vi.fn() },
}));

function makeDb(overrides: {
  jobRow?: any;
  candidateRow?: any;
  applicationRow?: any;
} = {}) {
  const {
    jobRow = { id: 'job-1', status: 'active', title: 'Senior Engineer' },
    candidateRow = null,
    applicationRow = null,
  } = overrides;

  const db = vi.fn().mockImplementation((table: string) => {
    return {
      where: vi.fn().mockImplementation((query: any) => {
        return {
          first: vi.fn().mockImplementation(() => {
            if (table === 'jobs' && query.id === 'job-1') return Promise.resolve(jobRow);
            if (table === 'candidates' && query.email === 'candidate@example.com') return Promise.resolve(candidateRow);
            if (table === 'applications') return Promise.resolve(applicationRow);
            return Promise.resolve(null);
          }),
        };
      }),
    };
  }) as any;

  db.fn = { now: vi.fn().mockReturnValue(new Date().toISOString()) };
  return db;
}

function makeRequest(overrides: {
  db?: any;
  formData?: any;
  recaptchaToken?: string;
  email?: string;
} = {}) {
  const parts = async function* () {
    yield { type: 'field', fieldname: 'name', value: 'Test Candidate' };
    yield { type: 'field', fieldname: 'email', value: overrides.email ?? 'candidate@example.com' };
    yield { type: 'field', fieldname: 'phone', value: '1234567890' };
    yield { type: 'field', fieldname: 'job_id', value: 'job-1' };
    yield { type: 'field', fieldname: 'recaptcha_token', value: overrides.recaptchaToken ?? 'test_token' };
    yield {
      type: 'field',
      fieldname: 'form_data',
      value: JSON.stringify(overrides.formData ?? { preferred_name: 'Test', current_city: 'Hyderabad' }),
    };
    yield {
      type: 'file',
      fieldname: 'resume',
      mimetype: 'application/pdf',
      toBuffer: async () => Buffer.from('dummy-pdf-content'),
    };
  };

  return {
    tenantDb: 'db' in overrides ? overrides.db : makeDb(),
    tenant: { id: 'tenant-1', db_name: 'tenant_db_1' },
    parts,
    log: { error: vi.fn(), info: vi.fn() },
  } as any;
}

function makeReply(): any {
  const reply: any = {
    _statusCode: 200,
    _payload: null as any,
    status(code: number) {
      reply._statusCode = code;
      return reply;
    },
    send(payload: any) {
      reply._payload = payload;
      return reply;
    },
  };
  return reply;
}

// ─────────────────────────────────────────────────────────────────────────────
// Test Suite
// ─────────────────────────────────────────────────────────────────────────────

describe('submitApplicationController — Unit & Validation Removal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueueAddedPayload = null;
  });

  it('TC-APP-VAL-01: successfully submits application when skills are completely omitted', async () => {
    const db = makeDb();
    const request = makeRequest({ db, formData: { preferred_name: 'Omitted skills candidate', current_city: 'Hyderabad' } });
    const reply = makeReply();

    await submitApplicationController(request, reply);

    expect(reply._statusCode).toBe(201);
    expect(reply._payload).toEqual({
      message: 'Application submitted',
      application_id: 'app-uuid-123',
    });
  });

  it('TC-APP-VAL-02: successfully submits application when skills array is empty', async () => {
    const db = makeDb();
    const request = makeRequest({
      db,
      formData: {
        preferred_name: 'Empty skills candidate',
        current_city: 'Hyderabad',
        skills: [],
      },
    });
    const reply = makeReply();

    await submitApplicationController(request, reply);

    expect(reply._statusCode).toBe(201);
    expect(reply._payload.application_id).toBe('app-uuid-123');
  });

  it('TC-APP-VAL-03: passes empty or partial skills to the database context in form_data', async () => {
    const db = makeDb();
    const partialSkills = [{ skill_name: 'Go' }];
    const request = makeRequest({
      db,
      formData: {
        preferred_name: 'Partial skills candidate',
        current_city: 'Hyderabad',
        skills: partialSkills,
      },
    });
    const reply = makeReply();

    await submitApplicationController(request, reply);

    expect(reply._statusCode).toBe(201);

    // Verifying partial skills reach the service layer
    expect(submitApplicationService).toHaveBeenCalledWith(
      expect.anything(), // db
      'candidate-uuid-123',
      'job-1',
      'https://blob.example.com/resumes/123.pdf',
      'screening',
      expect.objectContaining({
        form_data: expect.objectContaining({
          skills: partialSkills,
        }),
      })
    );

    // Verifying queue payload includes job_details and other parameters
    expect(mockQueueAddedPayload).toBeDefined();
    expect(mockQueueAddedPayload.job_id).toBe('job-1');
  });
});
