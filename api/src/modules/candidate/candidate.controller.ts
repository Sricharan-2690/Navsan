import { FastifyRequest, FastifyReply } from 'fastify';
import { createCandidateService, listCandidatesService, getCandidateService, getCandidateReportService } from './candidate.service.js';
import { CandidateInput } from './candidate.types.js';

export async function createCandidateController(
  request: FastifyRequest<{ Body: CandidateInput }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const { 
    name, email, phone, consent_flag, consent_notice_version 
  } = request.body;

  const input = {
    name,
    email,
    phone,
    consent_flag: !!consent_flag,
    consent_notice_version,
    consent_ip_address: request.ip
  };

  const candidate = await createCandidateService(db, input);
  return reply.status(201).send(candidate);
}

export async function listCandidatesController(request: FastifyRequest, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const candidates = await listCandidatesService(db);
  return reply.send(candidates);
}

export async function getCandidateController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const candidate = await getCandidateService(db, request.params.id);
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });
  return reply.send(candidate);
}

import { verifyOTP } from '../../utils/redisUtils.js';
import { deleteBlob } from '../../utils/blobStorage.js';

export async function deleteCandidateDataController(
  request: FastifyRequest<{ Body: { email: string; otp: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const { email, otp } = request.body;

  // 1. Verify OTP confirms identity
  const isValid = await verifyOTP(email, otp);
  if (!isValid) {
    return reply.status(401).send({ error: 'Invalid or expired OTP' });
  }

  // 2. Fetch candidate
  const candidate = await db('candidates').where({ email }).first();
  if (!candidate) {
    return reply.status(404).send({ error: 'Candidate not found' });
  }

  // 3. Fetch applications and delete blobs
  const applications = await db('applications').where({ candidate_id: candidate.id });
  
  for (const app of applications) {
    if (app.resume_blob_url) await deleteBlob(app.resume_blob_url);
    if (app.audio_blob_url) await deleteBlob(app.audio_blob_url);
    
    // Manually delete recruiter actions to avoid foreign key constraint error (no cascade)
    await db('recruiter_actions').where({ application_id: app.id }).del();
  }

  // 4. Delete candidate (this cascades applications, ai_reports, ai_agent_results)
  await db('candidates').where({ id: candidate.id }).del();

  request.log.info({
    step: 'candidate_gdpr_erasure',
    candidate_email_hash: Buffer.from(email).toString('base64'),
    tenant_id: request.tenant?.id,
  });

  return reply.send({ message: 'Candidate personal data permanently erased in compliance with GDPR' });
}

export async function getCandidateReportController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const report = await getCandidateReportService(db, request.params.id);
  if (!report) return reply.status(404).send({ error: 'Candidate not found' });

  return reply.send(report);
}