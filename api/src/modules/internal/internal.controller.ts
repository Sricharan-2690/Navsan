import { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../../db/knex.js';
import { getTenantDb } from '../../db/getTenantDb.js';
import { sendEmailQueue } from '../../queue/bullmq.js';
import { getMaskedId, generateStage2Token } from '../../utils/redisUtils.js';

export async function internalCallbackController(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as any;

  // Log the raw incoming body deeply to the terminal for debugging!
  console.dir(body, { depth: null, colors: true });

  // ─── STAGE 1: Resume Screening Callback ─────────────────────────────────────
  if (body.stage === 1) {
    const { 
      application_id, 
      job_id, 
      screening_result, 
      sensitive_data, 
      non_sensitive_data, 
      error: aiError, 
      tenant_db_name 
    } = body;

    // Use the tenant DB if provided, otherwise fall back to master DB
    const tenantDb = tenant_db_name ? getTenantDb(tenant_db_name) : db;

    if (aiError) {
      await tenantDb('applications')
        .where({ id: application_id })
        .update({ status: 'screening_failed', updated_at: tenantDb.fn.now() });
      request.log.error(`[Callback] Stage 1 failed for app ${application_id}: ${aiError}`);
      return reply.send({ status: 'ok', application_status: 'screening_failed' });
    }

    const application = await tenantDb('applications').where({ id: application_id }).first();
    if (!application) {
      return reply.status(404).send({ error: `Application ${application_id} not found` });
    }
    const candidate = await tenantDb('candidates').where({ id: application.candidate_id }).first();
    const job = await tenantDb('jobs').where({ id: application.job_id }).first();

    // 1. Save Resume Parses
    if (non_sensitive_data) {
      const parsesData = {
        application_id,
        summary: non_sensitive_data.summary || null,
        skills: JSON.stringify(non_sensitive_data.skills || {}),
        experience: JSON.stringify(non_sensitive_data.experience || []),
        projects: JSON.stringify(non_sensitive_data.projects || []),
        education: JSON.stringify(non_sensitive_data.education || []),
        achievements: JSON.stringify(non_sensitive_data.achievements || []),
        certifications: JSON.stringify(non_sensitive_data.certifications || []),
        publications: JSON.stringify(non_sensitive_data.publications || []),
        extra_sections: JSON.stringify(non_sensitive_data.extra_sections || {}),
        metadata: JSON.stringify(non_sensitive_data.metadata || {}),
      };
      
      const existingParse = await tenantDb('resume_parses').where({ application_id }).first();
      if (existingParse) {
        await tenantDb('resume_parses').where({ application_id }).update({ ...parsesData, updated_at: tenantDb.fn.now() });
      } else {
        await tenantDb('resume_parses').insert(parsesData);
      }
    }

    // 2. Save Screening Results
    const score = screening_result?.score || 0;
    const description = screening_result?.description || '';

    const existingResult = await tenantDb('ai_screening_results').where({ application_id }).first();
    if (existingResult) {
      await tenantDb('ai_screening_results').where({ application_id }).update({ score, description, created_at: tenantDb.fn.now() });
    } else {
      await tenantDb('ai_screening_results').insert({ application_id, score, description });
    }

    // 3. Update Candidate Location & Links
    if (sensitive_data && candidate) {
      const updateData: any = {};
      if (sensitive_data.location) updateData.location = sensitive_data.location;
      if (sensitive_data.links) updateData.links = JSON.stringify(sensitive_data.links); // Best to stringify json arrays for simplicity
      
      if (Object.keys(updateData).length > 0) {
        await tenantDb('candidates').where({ id: candidate.id }).update(updateData);
      }
    }

    // 4. Dynamic thresholding
    const threshold = job?.match_threshold || 65;
    const status = score >= threshold ? 'awaiting_audio' : 'rejected';

    await tenantDb('applications')
      .where({ id: application_id })
      .update({ status, stage1_score: score, updated_at: tenantDb.fn.now() });

    if (candidate) {
      if (status === 'awaiting_audio') {
        const stage2Token = await generateStage2Token(application_id);
        
        // ✅ PASS: Send Stage 2 invite
        await sendEmailQueue.add('stage2-invite', {
          to: candidate.email,
          subject: `🎉 Stage 2 Invitation — ${job?.title || 'Your Application'}`,
          template: 'stage2-invite',
          data: {
            name: candidate.name,
            job_title: job?.title || 'the role',
            stage2_link: `${process.env.FRONTEND_URL || 'https://talentbridge.io'}/stage2/${stage2Token}`,
          }
        });
        request.log.info(`[Callback] Stage 1 PASS (score: ${score} >= ${threshold}) → stage2-invite sent to ${candidate.email}`);
      } else {
        // ❌ FAIL: Send rejection email
        await sendEmailQueue.add('stage1-rejected', {
          to: candidate.email,
          subject: `Update on your application — ${job?.title || 'Your Application'}`,
          template: 'rejected',
          data: {
            name: candidate.name,
            job_title: job?.title || 'the role',
          }
        });
        request.log.info(`[Callback] Stage 1 FAIL (score: ${score} < ${threshold}) → rejection email sent to ${candidate.email}`);
      }
    }

    return reply.send({ status: 'ok', application_status: status });
  }

  // ─── STAGE 2: Full Analysis Callback ────────────────────────────────────────
  if (body.stage === 2) {
    const {
      processing_uuid,
      final_report_json,
      jd_match_result,
      risk_result,
      gate_decision,
      pipeline_status,
      timing,
      // Real agent field names from the Python pipeline
      consistency_checker_output,
      risk_analyzer_output,
      career_progression_output,
      depth_analyzer_output,
      skills_assessor_output,
    } = body;

    // 1. Resolve PII from Redis — includes tenant_db_name
    const pii = await getMaskedId(processing_uuid);
    if (!pii) {
      request.log.error(`[Unmasking] Failed to resolve processing_uuid: ${processing_uuid}`);
      return reply.status(404).send({ error: 'Processing mapping not found or expired' });
    }

    const { application_id, tenant_db_name } = pii;
    const tenantDb = tenant_db_name ? getTenantDb(tenant_db_name) : db;

    // 2. Extract metrics (null-safe for SKIP_LLM)
    const overallScoreRaw = final_report_json?.evaluation_summary?.overall_score ?? 0;
    const overallScore = Math.round(overallScoreRaw * 100);
    const jdMatchScore = jd_match_result?.match_score ?? null;
    const riskScore = risk_result?.risk_score ?? null;
    const finalRecommendation = final_report_json?.final_decision?.decision || 'unknown';
    const confidenceLevel = final_report_json?.signal_quality?.overall_signal_strength || 'unknown';

    // 3. Save AI report
    const [report] = await tenantDb('ai_reports').insert({
      application_id,
      overall_score: overallScore,
      jd_match_score: jdMatchScore,
      risk_score: riskScore,
      gate_decision: gate_decision || 'unknown',
      pipeline_status: pipeline_status || 'unknown',
      final_recommendation: finalRecommendation,
      confidence_level: confidenceLevel,
      combined_report: final_report_json || {},
      timing_metadata: timing || {},
      raw_output: body,
      processing_time_ms: timing?.total_time_ms || null,
      llm_provider: final_report_json?.metadata?.provider || 'unknown',
    }).returning('id');

    // 4. Save individual agent results — using REAL field names from Python pipeline
    const agentInserts: any[] = [];

    // Tier 1 agents (always present in both RUN_LLM and SKIP_LLM)
    if (jd_match_result) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'jd_matcher',
        result: jd_match_result,
        score: jdMatchScore != null ? Math.round(jdMatchScore * 100) : null,
        confidence_score: jd_match_result.confidence != null ? Math.round(jd_match_result.confidence * 100) : null,
        processing_time_ms: timing?.jd_matcher || null,
      });
    }

    if (risk_result) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'risk_analyzer',
        result: risk_result,
        score: riskScore != null ? Math.round((1 - riskScore) * 100) : null,
        confidence_score: risk_result.confidence != null ? Math.round(risk_result.confidence * 100) : null,
        processing_time_ms: timing?.risk_analyzer || null,
      });
    }

    // LLM agents (only present when gate_decision === 'RUN_LLM')
    if (consistency_checker_output) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'consistency_checker',
        result: consistency_checker_output,
        score: consistency_checker_output.confidence_score != null ? Math.round(consistency_checker_output.confidence_score * 100) : null,
        reasoning_chain: consistency_checker_output.reasoning || null,
        confidence_score: consistency_checker_output.confidence_score != null ? Math.round(consistency_checker_output.confidence_score * 100) : null,
        llm_metadata: consistency_checker_output.llm_metadata || null,
        processing_time_ms: timing?.consistency_checker || null,
      });
    }

    if (risk_analyzer_output) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'risk_analyzer_llm',
        result: risk_analyzer_output,
        score: risk_analyzer_output.credibility_score != null ? Math.round(risk_analyzer_output.credibility_score * 100) : null,
        reasoning_chain: risk_analyzer_output.reasoning || null,
        confidence_score: risk_analyzer_output.confidence_score != null ? Math.round(risk_analyzer_output.confidence_score * 100) : null,
        llm_metadata: risk_analyzer_output.llm_metadata || null,
        processing_time_ms: timing?.risk_analyzer_llm || null,
      });
    }

    if (career_progression_output) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'career_progression',
        result: career_progression_output,
        score: career_progression_output.domain_consistency?.score != null ? Math.round(career_progression_output.domain_consistency.score * 100) : null,
        reasoning_chain: career_progression_output.reasoning || null,
        confidence_score: career_progression_output.confidence_score != null ? Math.round(career_progression_output.confidence_score * 100) : null,
        llm_metadata: career_progression_output.llm_metadata || null,
        processing_time_ms: timing?.career_progression || null,
      });
    }

    if (depth_analyzer_output) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'depth_analyzer',
        result: depth_analyzer_output,
        score: depth_analyzer_output.overall_depth != null ? Math.round(depth_analyzer_output.overall_depth * 100) : null,
        reasoning_chain: depth_analyzer_output.reasoning || null,
        confidence_score: depth_analyzer_output.confidence_score != null ? Math.round(depth_analyzer_output.confidence_score * 100) : null,
        llm_metadata: depth_analyzer_output.llm_metadata || null,
        processing_time_ms: timing?.depth_analyzer || null,
      });
    }

    if (skills_assessor_output) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'skills_assessor',
        result: skills_assessor_output,
        score: skills_assessor_output.evaluation_summary?.overall_score != null ? Math.round(skills_assessor_output.evaluation_summary.overall_score * 100) : null,
        processing_time_ms: timing?.skills_assessor || null,
      });
    }

    if (agentInserts.length > 0) {
      await tenantDb('ai_agent_results').insert(agentInserts);
    }

    // 5. Update application status to review_ready
    await tenantDb('applications')
      .where({ id: application_id })
      .update({ status: 'review_ready', updated_at: tenantDb.fn.now() });

    request.log.info(`[Callback] Stage 2 complete (${gate_decision}) → app ${application_id} is review_ready (score: ${overallScore})`);

    return reply.send({ status: 'ok' });
  }

  return reply.status(400).send({ error: 'Invalid stage' });
}

export async function internalQuestionsCallbackController(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as any;
  const { job_id, tenant_db_name, questions } = body;

  request.log.info({ job_id, questions_count: questions?.length }, '[Callback] Received generated questions');
  console.dir(questions, { depth: null, colors: true });

  if (!job_id || !questions || !Array.isArray(questions)) {
    return reply.status(400).send({ error: 'Missing required fields: job_id or questions array' });
  }

  try {
    const tenantDb = getTenantDb(tenant_db_name || 'talentbridge_master');
    
    // Upsert the questions into the job_question_pools table
    const existingPool = await tenantDb('job_question_pools').where({ job_id }).first();
    
    if (existingPool) {
      await tenantDb('job_question_pools')
        .where({ job_id })
        .update({
          questions: JSON.stringify(questions),
          updated_at: tenantDb.fn.now()
        });
    } else {
      await tenantDb('job_question_pools').insert({
        job_id,
        questions: JSON.stringify(questions)
      });
    }

    request.log.info({ job_id }, '[Callback] Successfully saved questions pool');
    return reply.send({ status: 'ok' });
  } catch (error: any) {
    request.log.error({ job_id, err: error.message }, '[Callback] Error saving questions pool');
    return reply.status(500).send({ error: 'Internal server error while saving questions' });
  }
}
