import { FastifyRequest, FastifyReply } from 'fastify';
import { JobInput, JobUpdateInput, JobPostingInput } from './jobs.types.js';
import { 
  createJobService, listJobsService, getJobService, 
  updateJobService, closeJobService, getJobCandidatesService,
  formatJobResponse, getJobFiltersService
} from './jobs.service.js';
import { generateQuestionsQueue } from '../../queue/bullmq.js';

function normalizeSkillList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function validateCreateJobInput(jobData: JobInput): string[] {
  const errors: string[] = [];

  if (!jobData.title?.trim()) errors.push('Job title is required');
  if (!jobData.description?.trim()) errors.push('Job description is required');
  if (!jobData.opening_date) errors.push('Opening date is required');
  if (!jobData.closing_date) errors.push('Closing date is required');
  if (normalizeSkillList(jobData.core_skills).length === 0) {
    errors.push('At least one core skill is required for Stage 1 screening');
  }

  return errors;
}

export async function createJobController(
  request: FastifyRequest<{ Body: JobInput | JobPostingInput }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;
  if (!db || !user) return reply.status(401).send({ error: 'Unauthorized' });

  let jobData: JobInput;
  const body = request.body as any;

  if (body.job_posting) {
    const jp = body.job_posting;
    jobData = {
      title: jp.role_overview?.job_title || 'Untitled Job',
      description: jp.candidate_expectation || (body as any).description || '',
      department: jp.role_overview?.department_team,
      work_type: jp.role_overview?.work_type,
      employment_type: jp.role_overview?.employment_type,
      required_experience_years: jp.role_overview?.required_experience_years,
      salary_range: jp.role_overview?.salary_range,
      opening_date: jp.role_overview?.opening_date,
      closing_date: jp.role_overview?.closing_date,
      skill_requirement_level: jp.skill_requirement_level,
      onboarding_training: jp.onboarding_training,
      core_skills: jp.core_skills,
      evaluation_criteria: jp.evaluation_criteria,
      red_flags: jp.red_flags,
      nice_to_have: jp.nice_to_have,
      candidate_expectation: jp.candidate_expectation,
      match_threshold: jp.match_threshold || body.match_threshold || 60
    };
  } else {
    jobData = body;
  }

  jobData.core_skills = normalizeSkillList(jobData.core_skills);

  const validationErrors = validateCreateJobInput(jobData);
  if (validationErrors.length > 0) {
    return reply.status(400).send({
      error: 'Invalid job payload',
      details: validationErrors,
    });
  }

  const job = await createJobService(db, jobData, user.id);

  if (generateQuestionsQueue) {
    await generateQuestionsQueue.add('generate-questions', {
      job_id: job.id,
      tenant_id: request.tenant?.id,
      tenant_db_name: request.tenant?.db_name,
      job_details: formatJobResponse(job)
    });
  }

  return reply.status(201).send(job);
}

export async function listJobsController(
  request: FastifyRequest<{ Querystring: { location?: string; department?: string } }>, 
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const filters = {
    location: request.query.location,
    department: request.query.department
  };

  const jobs = await listJobsService(db, filters);
  const formattedJobs = jobs.map(formatJobResponse);
  
  return reply.send({
    tenant: request.tenant,
    jobs: formattedJobs
  });
}

export async function getJobFiltersController(request: FastifyRequest, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const filters = await getJobFiltersService(db);
  return reply.send(filters);
}

export async function getJobController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const job = await getJobService(db, request.params.id);
  if (!job) return reply.status(404).send({ error: 'Job not found' });
  
  return reply.send(formatJobResponse(job));
}

export async function updateJobController(
  request: FastifyRequest<{ Params: { id: string }, Body: JobUpdateInput }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const body = request.body as any;
  const updateData: any = {};
  const allowedFields = [
    'title', 'description', 'requirements', 'department', 'location', 'status',
    'match_threshold', 'opening_date', 'closing_date', 'work_type', 'employment_type',
    'required_experience_years', 'salary_range', 'skill_requirement_level',
    'onboarding_training', 'core_skills', 'evaluation_criteria', 'red_flags',
    'nice_to_have', 'candidate_expectation'
  ];

  // First, extract from nested job_posting if present (as a baseline)
  if (body.job_posting) {
    const jp = body.job_posting;
    if (jp.role_overview?.job_title !== undefined) updateData.title = jp.role_overview.job_title;
    if (jp.candidate_expectation !== undefined) updateData.description = jp.candidate_expectation;
    if (jp.role_overview?.department_team !== undefined) updateData.department = jp.role_overview.department_team;
    if (jp.role_overview?.work_type !== undefined) updateData.work_type = jp.role_overview.work_type;
    if (jp.role_overview?.employment_type !== undefined) updateData.employment_type = jp.role_overview.employment_type;
    if (jp.role_overview?.required_experience_years !== undefined) updateData.required_experience_years = jp.role_overview.required_experience_years;
    if (jp.role_overview?.salary_range !== undefined) updateData.salary_range = jp.role_overview.salary_range;
    if (jp.role_overview?.opening_date !== undefined) updateData.opening_date = jp.role_overview.opening_date;
    if (jp.role_overview?.closing_date !== undefined) updateData.closing_date = jp.role_overview.closing_date;
    if (jp.skill_requirement_level !== undefined) updateData.skill_requirement_level = jp.skill_requirement_level;
    if (jp.onboarding_training !== undefined) updateData.onboarding_training = jp.onboarding_training;
    if (jp.core_skills !== undefined) updateData.core_skills = jp.core_skills;
    if (jp.evaluation_criteria !== undefined) updateData.evaluation_criteria = jp.evaluation_criteria;
    if (jp.red_flags !== undefined) updateData.red_flags = jp.red_flags;
    if (jp.nice_to_have !== undefined) updateData.nice_to_have = jp.nice_to_have;
    if (jp.candidate_expectation !== undefined) updateData.candidate_expectation = jp.candidate_expectation;
    if (jp.match_threshold !== undefined) updateData.match_threshold = jp.match_threshold;
    if (body.status !== undefined) updateData.status = body.status;
  }

  // Then, let root level fields override nested fields (since they are usually modified directly in flat form)
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // Prevent empty updates
  if (Object.keys(updateData).length === 0) {
    return reply.status(400).send({ error: 'No valid fields provided for update' });
  }

  if (updateData.core_skills !== undefined) {
    updateData.core_skills = normalizeSkillList(updateData.core_skills);
    if (updateData.core_skills.length === 0) {
      return reply.status(400).send({
        error: 'Invalid job payload',
        details: ['At least one core skill is required for Stage 1 screening'],
      });
    }
  }

  const job = await updateJobService(db, request.params.id, updateData);
  if (!job) return reply.status(404).send({ error: 'Job not found' });
  
  return reply.send(formatJobResponse(job));
}

export async function closeJobController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  await closeJobService(db, request.params.id);
  return reply.send({ message: 'Job closed successfully' });
}

export async function getJobCandidatesController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  // Optional: Check if job exists first
  const job = await getJobService(db, request.params.id);
  if (!job) return reply.status(404).send({ error: 'Job not found' });

  const candidates = await getJobCandidatesService(db, request.params.id);
  return reply.send({
    count: candidates.length,
    candidates
  });
}

export async function getJobQuestionsController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(401).send({ error: 'Unauthorized' });

  const pool = await db('job_question_pools').where({ job_id: request.params.id }).first();
  if (!pool) {
    return reply.status(404).send({ error: 'No question pool found for this job. Questions may still be generating.' });
  }

  return reply.send({
    job_id: request.params.id,
    questions_count: Array.isArray(pool.questions) ? pool.questions.length : 0,
    questions: pool.questions,
    created_at: pool.created_at,
    updated_at: pool.updated_at
  });
}
