import { FastifyRequest, FastifyReply } from 'fastify';
import { getHmEscalatedApplicationsService } from './hm.service.js';
import { performRecruiterAction, RecruiterActionError } from '../recruiter/recruiter.service.js';

export async function listEscalatedApplicationsController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;

  if (!db) {
    return reply.status(400).send({ error: 'Tenant context missing' });
  }
  if (!user || !user.id) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }

  try {
    const escalatedApps = await getHmEscalatedApplicationsService(db, user.id);
    return reply.send({ data: escalatedApps });
  } catch (error) {
    request.log.error(error);
    return reply.status(500).send({ error: 'Failed to fetch escalated applications' });
  }
}

export async function hmApproveApplicationController(
  request: FastifyRequest<{ Params: { id: string }; Body: { reason?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;
  if (!db || !user || !user.id) return reply.status(401).send({ error: 'Unauthorized' });

  try {
    // LLD Data Isolation Guard: Verify the user is the assigned HM for this job
    const app = await db('applications').join('jobs', 'applications.job_id', 'jobs.id').where('applications.id', request.params.id).select('jobs.hiring_manager_id').first();
    if (!app || app.hiring_manager_id !== user.id) {
      return reply.status(403).send({ error: 'Forbidden: You are not the assigned Hiring Manager for this application' });
    }

    const actionRecord = await performRecruiterAction(db, request.params.id, user.id, {
      action: 'hm_approve',
      reason: request.body.reason || 'HM Approved'
    });
    return reply.status(201).send(actionRecord);
  } catch (error: any) {
    if (error instanceof RecruiterActionError) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    return reply.status(500).send({ error: 'Failed to approve application' });
  }
}

export async function hmRejectApplicationController(
  request: FastifyRequest<{ Params: { id: string }; Body: { reason?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;
  if (!db || !user || !user.id) return reply.status(401).send({ error: 'Unauthorized' });

  try {
    // LLD Data Isolation Guard: Verify the user is the assigned HM for this job
    const app = await db('applications').join('jobs', 'applications.job_id', 'jobs.id').where('applications.id', request.params.id).select('jobs.hiring_manager_id').first();
    if (!app || app.hiring_manager_id !== user.id) {
      return reply.status(403).send({ error: 'Forbidden: You are not the assigned Hiring Manager for this application' });
    }

    const actionRecord = await performRecruiterAction(db, request.params.id, user.id, {
      action: 'hm_reject',
      reason: request.body.reason || 'HM Rejected'
    });
    return reply.status(201).send(actionRecord);
  } catch (error: any) {
    if (error instanceof RecruiterActionError) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    return reply.status(500).send({ error: 'Failed to reject application' });
  }
}
