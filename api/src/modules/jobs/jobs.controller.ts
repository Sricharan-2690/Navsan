import { FastifyRequest, FastifyReply } from 'fastify';
import { JobInput, JobUpdateInput, JobPostingInput } from './jobs.types.js';
import { 
  createJobService, listJobsService, getJobService, 
  updateJobService, closeJobService, getJobCandidatesService,
  formatJobResponse
} from './jobs.service.js';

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

  const job = await createJobService(db, jobData, user.id);
  return reply.status(201).send(job);
}

export async function listJobsController(request: FastifyRequest, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const jobs = await listJobsService(db);
  const formattedJobs = jobs.map(formatJobResponse);
  
  return reply.send({
    tenant: request.tenant,
    jobs: formattedJobs
  });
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

  const job = await updateJobService(db, request.params.id, request.body);
  if (!job) return reply.status(404).send({ error: 'Job not found' });
  
  return reply.send(job);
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
