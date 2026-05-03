import { FastifyRequest, FastifyReply } from 'fastify';
import { RecruiterActionInput } from './recruiter.types.js';
import { performRecruiterAction, RecruiterActionError } from './recruiter.service.js';

export async function createActionController(
  request: FastifyRequest<{ Params: { id: string }; Body: RecruiterActionInput }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;

  if (!db || !user) {
    return reply.status(401).send({ error: 'Unauthorized or Tenant Context Missing' });
  }

  try {
    const actionRecord = await performRecruiterAction(
      db,
      request.params.id,
      user.id,
      request.body
    );

    return reply.status(201).send(actionRecord);
  } catch (error: any) {
    request.log.error(error);
    if (error.message === 'Application not found') {
      return reply.status(404).send({ error: error.message });
    }
    if (error instanceof RecruiterActionError) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    return reply.status(500).send({ error: 'Failed to perform recruiter action' });
  }
}

export async function getDashboardMetricsController(
  request: FastifyRequest<{ Querystring: { job_id?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) {
    return reply.status(401).send({ error: 'Unauthorized or Tenant Context Missing' });
  }

  try {
    const { getDashboardMetricsService } = await import('./recruiter.service.js');
    const metrics = await getDashboardMetricsService(db, request.query.job_id);
    return reply.send(metrics);
  } catch (error: any) {
    request.log.error(error);
    return reply.status(500).send({ error: 'Failed to fetch dashboard metrics' });
  }
}

export async function listScreeningResultsController(
  request: FastifyRequest<{ Querystring: { job_id?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) {
    return reply.status(401).send({ error: 'Unauthorized or Tenant Context Missing' });
  }

  try {
    const { listScreeningResultsService } = await import('./recruiter.service.js');
    const results = await listScreeningResultsService(db, request.query.job_id);
    return reply.send(results);
  } catch (error: any) {
    request.log.error(error);
    return reply.status(500).send({ error: 'Failed to fetch screening results' });
  }
}
