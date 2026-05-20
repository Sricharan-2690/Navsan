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
      screening_result,
      error: aiError,
      tenant_db_name,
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

    const score = screening_result?.score ?? 0;
    const threshold = job?.match_threshold || 60;
    const status = score >= threshold ? 'awaiting_audio' : 'rejected';
    const diagnostics = {
      score,
      threshold,
      outcome: status,
      description: screening_result?.description ?? null,
      gate_decision: body._diagnostics?.gate_decision ?? null,
      gate_reason: body._diagnostics?.gate_reason ?? null,
      risk_score: body._diagnostics?.risk_score ?? null,
      matched_skills: body._diagnostics?.matched_skills ?? [],
      missing_skills: body._diagnostics?.missing_skills ?? [],
      resume_skills: body._diagnostics?.resume_skills ?? [],
      transcript_skills: body._diagnostics?.transcript_skills ?? [],
      jd_skills: body._diagnostics?.jd_skills ?? [],
      preferred_skills: body._diagnostics?.preferred_skills ?? [],
      factor_scores: body._diagnostics?.factor_scores ?? null,
      factor_availability: body._diagnostics?.factor_availability ?? null,
      factor_details: body._diagnostics?.factor_details ?? null,
      confidence: body._diagnostics?.confidence ?? null,
      factors_available: body._diagnostics?.factors_available ?? null,
      factors_expected: body._diagnostics?.factors_expected ?? null,
      resume_quality: body._diagnostics?.resume_quality ?? null,
      jd_quality: body._diagnostics?.jd_quality ?? null,
      processing_time_ms: body._diagnostics?.processing_time_ms ?? null,
    };

    await tenantDb('applications')
      .where({ id: application_id })
      .update({
        status,
        stage1_score: score,
        stage1_diagnostics: JSON.stringify(diagnostics),
        updated_at: tenantDb.fn.now(),
      });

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

    if (body.error || pipeline_status === 'FAILED') {
      await tenantDb('applications')
        .where({ id: application_id })
        .update({
          status: 'processing_failed',
          updated_at: tenantDb.fn.now(),
        });

      request.log.error(
        { application_id, processing_uuid, error: body.error, pipeline_status },
        '[Callback] Stage 2 failed; application marked processing_failed'
      );

      return reply.send({
        status: 'ok',
        application_status: 'processing_failed',
      });
    }

    // 2. Extract metrics (null-safe for SKIP_LLM)
    const overallScoreRaw = final_report_json?.evaluation_summary?.overall_score ?? 0;
    const overallScore = Math.round(overallScoreRaw * 100);
    const jdMatchScore = jd_match_result?.match_score ?? null;
    const riskScore = risk_result?.risk_score ?? null;
    const confidenceLevel = final_report_json?.signal_quality?.overall_signal_strength || 'unknown';

    // 3. Build combined_report. Per LLD Section 2.3, ai_reports stores only
    // structured numeric/categorical fields as columns; everything else lives
    // here. Fold the orchestrator metadata that used to have its own columns
    // (gate_decision, pipeline_status, jd/risk scalars, raw callback, timing)
    // into this JSONB so the data isn't lost.
    const combinedReport = {
      ...(final_report_json || {}),
      orchestrator: {
        gate_decision: gate_decision || 'unknown',
        pipeline_status: pipeline_status || 'unknown',
        jd_match_score: jdMatchScore,
        risk_score: riskScore,
        timing: timing || {},
      },
      raw_callback: body,
    };

    // 4. Save AI report (LLD-only columns)
    const [report] = await tenantDb('ai_reports').insert({
      application_id,
      overall_score: overallScore,
      confidence_level: confidenceLevel,
      combined_report: combinedReport,
      processing_time_ms: timing?.total_time_ms || null,
      llm_provider: final_report_json?.metadata?.provider || 'unknown',
    }).returning('id');

    // 5. Save individual agent results — using REAL field names from Python pipeline.
    // Every row carries agent_version per LLD Section 2.3 (default '1.0' until we
    // start versioning prompts/models per-agent).
    //
    // The orchestrator returns {} for LLM agent outputs that didn't run (e.g.
    // SKIP_LLM path), and {} is truthy in JS — guard each insert on actual
    // content so we don't pollute ai_agent_results with empty rows.
    const hasContent = (o: any): boolean =>
      o != null && typeof o === 'object' && Object.keys(o).length > 0;
    const agentInserts: any[] = [];

    // Tier 1 agents (always present in both RUN_LLM and SKIP_LLM)
    // EU AI Act traceability: every agent — local NLP and LLM — persists a
    // reasoning_chain. Local agents don't emit a narrative field, so we compose
    // one from their structured outputs here.
    if (hasContent(jd_match_result)) {
      const matched = jd_match_result.matched_required || [];
      const missing = jd_match_result.missing_required || [];
      const required = jd_match_result.required_skills || [];
      const coverage = jd_match_result.skill_coverage ?? 0;
      const score = jd_match_result.match_score ?? 0;
      const reasoningParts = [`Matched ${matched.length}/${required.length} required skills via semantic similarity.`];
      if (matched.length) reasoningParts.push(`Matched: ${matched.slice(0, 8).join(', ')}.`);
      if (missing.length) reasoningParts.push(`Missing: ${missing.slice(0, 8).join(', ')}.`);
      reasoningParts.push(`Skill coverage: ${coverage.toFixed(2)}. Match score: ${score.toFixed(2)}.`);
      agentInserts.push({
        report_id: report.id,
        agent_name: 'jd_matcher',
        agent_version: '1.0',
        result: jd_match_result,
        score: jdMatchScore != null ? Math.round(jdMatchScore * 100) : null,
        reasoning_chain: reasoningParts.join(' '),
        confidence_score: jd_match_result.confidence != null ? Math.round(jd_match_result.confidence * 100) : null,
        processing_time_ms: timing?.jd_matcher || null,
      });
    }

    if (hasContent(risk_result)) {
      const score = risk_result.risk_score ?? 0;
      const signals = risk_result.risk_signals || [];
      const reasoning = signals.length === 0
        ? `No risk signals detected. Risk score: ${score.toFixed(2)} (low).`
        : `Detected ${signals.length} risk signal(s): ${signals.slice(0, 6).map((s: any) => s.signal_type || s.type || 'unknown').join(', ')}. Risk score: ${score.toFixed(2)}.`;
      agentInserts.push({
        report_id: report.id,
        agent_name: 'risk_analyzer',
        agent_version: '1.0',
        result: risk_result,
        score: riskScore != null ? Math.round((1 - riskScore) * 100) : null,
        reasoning_chain: reasoning,
        confidence_score: risk_result.confidence != null ? Math.round(risk_result.confidence * 100) : null,
        processing_time_ms: timing?.risk_analyzer || null,
      });
    }

    // LLM agents (only present when gate_decision === 'RUN_LLM')
    if (hasContent(consistency_checker_output)) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'consistency_checker',
        agent_version: '1.0',
        result: consistency_checker_output,
        score: consistency_checker_output.confidence_score != null ? Math.round(consistency_checker_output.confidence_score * 100) : null,
        reasoning_chain: consistency_checker_output.reasoning || null,
        confidence_score: consistency_checker_output.confidence_score != null ? Math.round(consistency_checker_output.confidence_score * 100) : null,
        llm_metadata: consistency_checker_output.llm_metadata || null,
        processing_time_ms: timing?.consistency_checker || null,
      });
    }

    if (hasContent(risk_analyzer_output)) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'risk_analyzer_llm',
        agent_version: '1.0',
        result: risk_analyzer_output,
        score: risk_analyzer_output.credibility_score != null ? Math.round(risk_analyzer_output.credibility_score * 100) : null,
        reasoning_chain: risk_analyzer_output.reasoning || null,
        confidence_score: risk_analyzer_output.confidence_score != null ? Math.round(risk_analyzer_output.confidence_score * 100) : null,
        llm_metadata: risk_analyzer_output.llm_metadata || null,
        processing_time_ms: timing?.risk_analyzer_llm || null,
      });
    }

    if (hasContent(career_progression_output)) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'career_progression',
        agent_version: '1.0',
        result: career_progression_output,
        score: career_progression_output.domain_consistency?.score != null ? Math.round(career_progression_output.domain_consistency.score * 100) : null,
        reasoning_chain: career_progression_output.reasoning || null,
        confidence_score: career_progression_output.confidence_score != null ? Math.round(career_progression_output.confidence_score * 100) : null,
        llm_metadata: career_progression_output.llm_metadata || null,
        processing_time_ms: timing?.career_progression || null,
      });
    }

    if (hasContent(depth_analyzer_output)) {
      agentInserts.push({
        report_id: report.id,
        agent_name: 'depth_analyzer',
        agent_version: '1.0',
        result: depth_analyzer_output,
        score: depth_analyzer_output.overall_depth != null ? Math.round(depth_analyzer_output.overall_depth * 100) : null,
        reasoning_chain: depth_analyzer_output.reasoning || null,
        confidence_score: depth_analyzer_output.confidence_score != null ? Math.round(depth_analyzer_output.confidence_score * 100) : null,
        llm_metadata: depth_analyzer_output.llm_metadata || null,
        processing_time_ms: timing?.depth_analyzer || null,
      });
    }

    if (hasContent(skills_assessor_output)) {
      // skills_assessor (Agent 3) is the final synthesis — it returns the full
      // report shape rather than the {reasoning, confidence_score, llm_metadata}
      // triple the other LLM agents emit. Compose those fields from its outputs
      // so ai_agent_results stays uniform per LLD (EU AI Act traceability).
      const breakdown = skills_assessor_output.score_breakdown || {};
      const summary = skills_assessor_output.evaluation_summary || {};
      const decision = skills_assessor_output.final_decision || {};
      const reasoningParts = [
        summary.summary_statement,
        breakdown.core_skills?.reasoning && `Core skills: ${breakdown.core_skills.reasoning}`,
        breakdown.experience_relevance?.reasoning && `Experience: ${breakdown.experience_relevance.reasoning}`,
        breakdown.domain_knowledge?.reasoning && `Domain: ${breakdown.domain_knowledge.reasoning}`,
        breakdown.communication?.reasoning && `Communication: ${breakdown.communication.reasoning}`,
        breakdown.behavioral_fit?.reasoning && `Behavioral: ${breakdown.behavioral_fit.reasoning}`,
        decision.hiring_manager_note,
      ].filter(Boolean) as string[];
      // Agent emits a categorical confidence ('high'/'medium'/'low'); persist as
      // the same 0–100 scale the other agents use.
      const confidenceMap: Record<string, number> = { high: 90, medium: 70, low: 50 };
      const confidenceLabel = (summary.confidence || '').toString().toLowerCase();
      agentInserts.push({
        report_id: report.id,
        agent_name: 'skills_assessor',
        agent_version: '1.0',
        result: skills_assessor_output,
        score: summary.overall_score != null ? Math.round(summary.overall_score * 100) : null,
        reasoning_chain: reasoningParts.length ? reasoningParts.join(' | ') : null,
        confidence_score: confidenceMap[confidenceLabel] ?? null,
        llm_metadata: skills_assessor_output.metadata || null,
        processing_time_ms: timing?.skills_assessor || null,
      });
    }

    if (agentInserts.length > 0) {
      await tenantDb('ai_agent_results').insert(agentInserts);
    }

    // 6. Update application status to review_ready ONLY if it hasn't been manually resolved
    // This handles the edge case where an HM or Recruiter approves/rejects before Stage 2 completes.
    await tenantDb('applications')
      .where({ id: application_id })
      .whereNotIn('status', ['shortlisted', 'technical_interview', 'hr_round', 'offer', 'selected', 'rejected'])
      .update({ status: 'review_ready', updated_at: tenantDb.fn.now() });

    request.log.info(`[Callback] Stage 2 complete (${gate_decision}) → app ${application_id} AI report saved (status preserved if manually advanced)`);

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

    const parseExisting = (raw: any): any[] => {
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string') {
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    let finalQuestions = questions;
    if (existingPool) {
      const existingQuestions = parseExisting(existingPool.questions);
      const userProvided = existingQuestions.filter((q: any) => q?.source === 'user_provided');
      finalQuestions = [...userProvided, ...questions];
    }

    if (existingPool) {
      await tenantDb('job_question_pools')
        .where({ job_id })
        .update({
          questions: JSON.stringify(finalQuestions),
          updated_at: tenantDb.fn.now()
        });
    } else {
      await tenantDb('job_question_pools').insert({
        job_id,
        questions: JSON.stringify(finalQuestions),
        created_at: tenantDb.fn.now(),
        updated_at: tenantDb.fn.now(),
      });
    }

    request.log.info({ job_id }, '[Callback] Successfully saved questions pool');
    return reply.send({ status: 'ok' });
  } catch (error: any) {
    request.log.error({ job_id, err: error.message }, '[Callback] Error saving questions pool');
    return reply.status(500).send({ error: 'Internal server error while saving questions' });
  }
}
