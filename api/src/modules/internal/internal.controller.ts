import { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../../db/knex.js';
import { getTenantDb } from '../../db/getTenantDb.js';
import { sendEmailQueue } from '../../queue/bullmq.js';
import { getMaskedId } from '../../utils/redisUtils.js';

export async function internalCallbackController(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as any;

  // ─── STAGE 1: Resume Screening Callback ─────────────────────────────────────
  if (body.stage === 1) {
    const { application_id, score, reasoning, tenant_db_name } = body;

    // Use the tenant DB if provided, otherwise fall back to master DB
    const tenantDb = tenant_db_name ? getTenantDb(tenant_db_name) : db;

    const status = score >= 65 ? 'awaiting_audio' : 'rejected';

    await tenantDb('applications')
      .where({ id: application_id })
      .update({ status, stage1_score: score, updated_at: tenantDb.fn.now() });

    // Fetch application → candidate + job for email
    const application = await tenantDb('applications').where({ id: application_id }).first();
    const candidate   = await tenantDb('candidates').where({ id: application?.candidate_id }).first();
    const job         = await tenantDb('jobs').where({ id: application?.job_id }).first();

    if (candidate) {
      if (status === 'awaiting_audio') {
        // ✅ PASS: Send Stage 2 invite with name and job title
        await sendEmailQueue.add('stage2-invite', {
          to: candidate.email,
          subject: `🎉 Stage 2 Invitation — ${job?.title || 'Your Application'}`,
          template: 'stage2-invite',
          data: {
            name: candidate.name,
            job_title: job?.title || 'the role',
            stage2_link: `${process.env.FRONTEND_URL || 'https://talentbridge.io'}/stage2/${application_id}`,
          }
        });
        request.log.info(`[Callback] Stage 1 PASS → stage2-invite sent to ${candidate.email}`);
      } else {
        // ❌ FAIL: Send rejection email (Gap 1 fix)
        await sendEmailQueue.add('stage1-rejected', {
          to: candidate.email,
          subject: `Update on your application — ${job?.title || 'Your Application'}`,
          template: 'rejected',
          data: {
            name: candidate.name,
            job_title: job?.title || 'the role',
          }
        });
        request.log.info(`[Callback] Stage 1 FAIL (score: ${score}) → rejection email sent to ${candidate.email}`);
      }
    }

    return reply.send({ status: 'ok', application_status: status });
  }

  // ─── STAGE 2: Full Analysis Callback ────────────────────────────────────────
  if (body.stage === 2) {
    const { processing_uuid, final_report_json, jd_match_result, risk_result, gate_decision, pipeline_status, timing } = body;

    // 1. Resolve PII from Redis — includes tenant_db_name
    const pii = await getMaskedId(processing_uuid);
    if (!pii) {
      request.log.error(`[Unmasking] Failed to resolve processing_uuid: ${processing_uuid}`);
      return reply.status(404).send({ error: 'Processing mapping not found or expired' });
    }

    const { application_id, tenant_db_name } = pii;
    const tenantDb = tenant_db_name ? getTenantDb(tenant_db_name) : db;

    // Extract metrics
    const overallScoreRaw = final_report_json?.evaluation_summary?.overall_score || 0;
    const overallScore = Math.round(overallScoreRaw * 100);
    const jdMatchScore = jd_match_result?.match_score || null;
    const riskScore = risk_result?.risk_score || null;
    const finalRecommendation = final_report_json?.final_decision?.decision || 'unknown';

    // 3. Save AI report
    const [report] = await tenantDb('ai_reports').insert({
      application_id,
      overall_score: overallScore,
      jd_match_score: jdMatchScore,
      risk_score: riskScore,
      gate_decision: gate_decision || 'unknown',
      pipeline_status: pipeline_status || 'unknown',
      final_recommendation: finalRecommendation,
      confidence_level: 'high', // can be dynamic based on signal_quality
      combined_report: final_report_json || {},
      timing_metadata: timing || {},
      raw_output: body,
      llm_provider: final_report_json?.metadata?.provider || 'unknown',
    }).returning('id');

    // 4. Save individual agent results dynamically
    const agentInserts: any[] = [];
    
    // Explicit mappings for known agent blocks
    if (body.agent_1_output) {
      agentInserts.push({ report_id: report.id, agent_name: 'consistency_checker', result: body.agent_1_output, score: null });
    }
    if (body.agent_2_output) {
      agentInserts.push({ report_id: report.id, agent_name: 'depth_analyzer', result: body.agent_2_output, score: Math.round((body.agent_2_output.overall_score || 0) * 100) });
    }
    if (body.agent_3_output) {
      agentInserts.push({ report_id: report.id, agent_name: 'risk_analyzer_llm', result: body.agent_3_output, score: Math.round((body.agent_3_output.credibility_score || 0) * 100) });
    }
    if (body.agent_4_output) {
      agentInserts.push({ report_id: report.id, agent_name: 'career_progression', result: body.agent_4_output, score: Math.round((body.agent_4_output.domain_consistency?.score || 0) * 100) });
    }
    if (jd_match_result) {
      agentInserts.push({ report_id: report.id, agent_name: 'jd_matcher', result: jd_match_result, score: Math.round(jdMatchScore * 100) });
    }
    if (risk_result) {
      agentInserts.push({ report_id: report.id, agent_name: 'risk_analyzer', result: risk_result, score: Math.round((1 - riskScore) * 100) }); // Inverse risk for score
    }

    if (agentInserts.length > 0) {
      await tenantDb('ai_agent_results').insert(agentInserts);
    }

    // 5. Update application status to review_ready
    await tenantDb('applications')
      .where({ id: application_id })
      .update({ status: 'review_ready', updated_at: tenantDb.fn.now() });

    request.log.info(`[Callback] Stage 2 complete → app ${application_id} is review_ready (score: ${overallScore})`);

    return reply.send({ status: 'ok' });
  }

  return reply.status(400).send({ error: 'Invalid stage' });
}
