import knex from 'knex';
import { db as masterDb } from '../knex.js';

async function seedAiResults() {
  let tdb: ReturnType<typeof knex> | null = null;
  try {
    // 1. Get tenant DB
    const tenant = await masterDb('tenants').where({ subdomain: 'navsan' }).first();
    if (!tenant) { console.log('Navsan tenant not found.'); process.exit(1); }

    tdb = knex({
      client: 'pg',
      connection: {
        host: process.env.MASTER_DB_HOST || 'localhost',
        port: Number(process.env.MASTER_DB_PORT) || 5432,
        user: process.env.MASTER_DB_USER || 'postgres',
        password: process.env.MASTER_DB_PASSWORD || 'postgres',
        database: tenant.db_name,
      },
    });

    // 2. Get or create a sample application to link AI results to
    let application = await tdb('applications').first();
    if (!application) {
      // Need a candidate and job first
      let candidate = await tdb('candidates').first();
      if (!candidate) {
        const [c] = await tdb('candidates').insert({
          name: 'Arjun Sharma',
          email: 'arjun.sharma@example.com',
          phone: '+91-9876543210',
          consent_flag: true,
          consent_timestamp: new Date().toISOString(),
        }).returning('*');
        candidate = c;
        console.log('Created sample candidate:', candidate.id);
      }

      let job = await tdb('jobs').first();
      if (!job) { console.log('No job found. Please seed a job first using seed_rich_job.ts'); process.exit(1); }

      const [app] = await tdb('applications').insert({
        candidate_id: candidate.id,
        job_id: job.id,
        status: 'review_ready',
        stage: 2,
        stage1_score: 78,
        resume_blob_url: 'https://storage.example.com/resumes/arjun-sharma-resume.pdf',
        audio_blob_url: 'https://storage.example.com/audio/arjun-sharma-interview.mp3',
      }).returning('*');
      application = app;
      console.log('Created sample application:', application.id);
    }

    // 3. Delete existing AI report for this application (to avoid UNIQUE constraint error on re-run)
    await tdb('ai_reports').where({ application_id: application.id }).delete();
    console.log('Cleared existing AI report for application:', application.id);

    // 4. Insert into ai_reports  
    // overall_score from final_report_json.evaluation_summary.overall_score (0.72 * 100 = 72)
    const [report] = await tdb('ai_reports').insert({
      application_id: application.id,
      overall_score: 72,                // 0.72 * 100
      jd_match_score: 0.6478,           // from jd_match_result.match_score
      risk_score: 0.144,                // from risk_result.risk_score
      gate_decision: 'run_llm',         // gate_decision field
      pipeline_status: 'ok',            // pipeline_status field
      final_recommendation: 'proceed',  // final_report_json.final_decision.decision
      confidence_level: 'high',
      combined_report: JSON.stringify({
        evaluation_summary: {
          recommendation: 'proceed',
          overall_score: 0.72,
          role_fit: 'adjacent_fit',
          summary_statement: 'Candidate has strong technical skills with minor experience gaps.'
        },
        score_breakdown: {
          core_skills: { score: 0.85, weight: 0.3, reasoning: 'Strong match on key technologies like AWS, Kubernetes, and Redis.', confidence: 'high' },
          experience_relevance: { score: 0.72, weight: 0.25, reasoning: 'Relevant experience but limited in some areas.', confidence: 'medium' },
          domain_knowledge: { score: 0.68, weight: 0.2, reasoning: 'Good depth in core areas like distributed systems and microservices.', confidence: 'high' },
          communication: { score: 0.9, weight: 0.15, reasoning: 'Clear and structured responses.', confidence: 'high' },
          behavioral_fit: { score: 0.82, weight: 0.1, reasoning: 'Shows ownership and mentoring skills.', confidence: 'medium' },
          final_score: 0.72,
        },
        missing_skills: ['GCP'],
        strengths: ['Strong technical depth', 'Clear communication', 'Leadership and mentoring skills'],
        interview_guidance: {
          recommended_round: 'technical',
          focus_areas: [{ area: 'GCP experience', reason: 'Missing required skill.' }],
          suggested_questions: [{ question: 'Can you discuss your experience with GCP services?', purpose: 'Assess GCP knowledge.' }],
        },
        final_decision: {
          decision: 'proceed',
          justification: {
            strengths: ['Strong technical skills', 'Clear communication', 'Leadership and mentoring skills'],
            concerns: ['Limited GCP experience'],
          },
          hiring_manager_note: 'Candidate has strong potential for growth and fit within the team.'
        },
        signal_quality: { overall_signal_strength: 'moderate', resume_completeness: 'high', transcript_word_count: 341, low_signal_flags: [] },
        metadata: { agents_used: ['agent_1', 'agent_2', 'agent_3', 'agent_4', 'tier1_jd_matcher', 'tier1_risk_analyzer'], tier1_gate_passed: true, provider: 'ollama', model: 'ollama/qwen2.5:7b', latency_ms: 56016, token_estimate: 9645 }
      }),
      timing_metadata: JSON.stringify({
        jd_matcher: 10530,
        risk_analyzer: 0,
        preprocessor: 16,
        consistency_checker: 49344,
        depth_analyzer: 102109,
        career_progression: 40952,
        final_scorer: 56016,
      }),
      processing_time_ms: 56016,
      llm_provider: 'ollama',
    }).returning('*');

    console.log(`\n✅ Inserted ai_reports row:  report_id = ${report.id}`);

    // 5. Insert individual agent results into ai_agent_results
    const agentRows = [
      {
        report_id: report.id,
        agent_name: 'jd_matcher',
        agent_version: '1.0',
        score: 65, // 0.6478 * 100 ≈ 65
        processing_time_ms: 10530,
        result: JSON.stringify({
          match_score: 0.6478,
          resume_sim: 0.6709,
          transcript_sim: 0.3698,
          skill_coverage: 0.875,
          matched_skills: ['aws', 'docker', 'kubernetes', 'microservices', 'postgresql', 'redis'],
          missing_skills: ['gcp'],
          required_skills: ['aws', 'aws/gcp', 'docker', 'gcp', 'kubernetes', 'microservices', 'postgresql', 'redis'],
          confidence: 1.0,
        }),
        reasoning_chain: 'Cosine similarity computed on resume and transcript embeddings vs JD. Skill coverage at 87.5%, missing GCP.',
        confidence_score: 100,
        llm_metadata: JSON.stringify({ provider: 'ollama', model: 'ollama/qwen2.5:7b', latency_ms: 10530 }),
      },
      {
        report_id: report.id,
        agent_name: 'risk_analyzer',
        agent_version: '1.0',
        score: 86, // (1 - 0.144) * 100 = 86 (inverse of risk)
        processing_time_ms: 0,
        result: JSON.stringify({
          risk_score: 0.144,
          buzzword_density: 0.002,
          buzzwords_found: ['scalable'],
          vague_phrase_count: 1,
          vague_phrases: ['worked on'],
          unquantified_count: 1,
          absolute_claim_count: 2,
          tenure_risk: false,
          risk_signals: [{ risk_type: 'overstatement', severity: 'low', description: 'Absolute language used 2 times', evidence: 'Terms: zero' }],
          confidence: 1.0,
        }),
        reasoning_chain: 'Low risk candidate. Minor overstatement of absolute language. No tenure risk detected.',
        confidence_score: 100,
        llm_metadata: JSON.stringify({ provider: 'ollama', model: 'ollama/qwen2.5:7b' }),
      },
      {
        report_id: report.id,
        agent_name: 'consistency_checker',
        agent_version: '1.0',
        score: 70, // 0.7 confidence score
        processing_time_ms: 49344,
        result: JSON.stringify({
          inconsistencies_count: 4,
          severity_breakdown: { medium: 4, low: 0, high: 0 },
          inconsistencies: [
            { type: 'exaggeration', topic: 'Redis caching implementation', severity: 'medium', judgment_confidence: { score: 0.6, limiting_factor: 'Resume claim is more specific than transcript supports' } },
            { type: 'exaggeration', topic: 'Kafka event sourcing', severity: 'medium', judgment_confidence: { score: 0.6, limiting_factor: 'Resume claim is more specific than transcript supports' } },
            { type: 'exaggeration', topic: 'Kubernetes deployment', severity: 'medium', judgment_confidence: { score: 0.6, limiting_factor: 'Resume claim is more specific than transcript supports' } },
            { type: 'exaggeration', topic: 'Observability', severity: 'medium', judgment_confidence: { score: 0.6, limiting_factor: 'Resume claim is more specific than transcript supports' } },
          ],
          verified_claims_count: 5,
          missing_claims_count: 1,
          areas_to_probe: [
            { topic: 'Distributed transactions and event sourcing', priority: 'medium' },
            { topic: 'Cache stampede handling', priority: 'medium' },
            { topic: 'Observability metrics', priority: 'medium' },
          ],
          signal_quality: { transcript_coverage: 'adequate', limiting_factors: ['Resume claims are more specific than transcript details'] },
        }),
        reasoning_chain: 'Resume overstates specific metrics (latency %, events/sec) compared to what candidate described in transcript. Core claims verified but specifics unconfirmed.',
        confidence_score: 70,
        llm_metadata: JSON.stringify({ provider: 'ollama', model: 'ollama/deepseek-r1:8b', latency_ms: 49344, token_estimate: 6177 }),
      },
      {
        report_id: report.id,
        agent_name: 'depth_analyzer',
        agent_version: '1.0',
        score: 80, // overall_score = 0.80 * 100
        processing_time_ms: 102109,
        result: JSON.stringify({
          overall_score: 0.8,
          overall_depth: 0.76,
          topics_evaluated: 6,
          depth_breakdown: {
            'Distributed Systems': { depth_level: 'deep', score: 0.9 },
            'Redis Caching': { depth_level: 'adequate', score: 0.7 },
            'AWS Experience': { depth_level: 'adequate', score: 0.7 },
            'Leadership & Mentoring': { depth_level: 'adequate', score: 0.7 },
            'Microservices Migration': { depth_level: 'deep', score: 0.9 },
            'FastAPI': { depth_level: 'shallow', score: 0.5 },
          },
          behavioral_assessment: {
            problem_solving: 'strong',
            communication_clarity: 'strong',
            independence: 'high',
            teamwork: 'adequate',
          },
          calibration_signals: [
            { topic: 'FastAPI', claimed_level: 'expert', demonstrated_level: 'shallow', direction: 'overreach', severity: 'medium' },
            { topic: 'Distributed Systems', claimed_level: 'expert', demonstrated_level: 'deep', direction: 'accurate', severity: 'low' },
          ],
        }),
        reasoning_chain: 'Strong in distributed systems and microservices. FastAPI claim is an overreach. Behavioral assessment shows strong communication and independence.',
        confidence_score: 20, // low confidence per agent output
        llm_metadata: JSON.stringify({ provider: 'ollama', model: 'ollama/deepseek-r1:8b', latency_ms: 102109, token_estimate: 7410 }),
      },
      {
        report_id: report.id,
        agent_name: 'career_progression',
        agent_version: '1.0',
        score: 90, // domain_consistency score = 0.9 * 100
        processing_time_ms: 40952,
        result: JSON.stringify({
          career_trajectory: 'linear',
          avg_tenure_months: 48.0,
          domain_changes: 0,
          trajectory_risk: 'low',
          role_history: [
            { title: 'Senior Backend Engineer', company: 'ScaleX Technologies', duration: '23 months', seniority_change: 'promotion', relevance_to_jd: 1.0 },
            { title: 'Backend Engineer', company: 'CloudNova', duration: '30 months', seniority_change: 'first_role', relevance_to_jd: 0.8 },
          ],
          domain_consistency: { score: 0.9, level: 'coherent', alignment_with_jd: 0.95 },
          experience_summary: { total_years: 6.0, relevant_years: 6.0, seniority_match: 'above_level' },
        }),
        reasoning_chain: 'Linear career progression in backend engineering. 6 years total, 6 relevant. Domain consistency score 0.9. Exceeds JD experience requirement of 5 years.',
        confidence_score: 85,
        llm_metadata: JSON.stringify({ provider: 'ollama', model: 'ollama/deepseek-r1:8b', latency_ms: 40952, token_estimate: 4121 }),
      },
    ];

    await tdb('ai_agent_results').insert(agentRows);
    console.log(`✅ Inserted ${agentRows.length} ai_agent_results rows`);
    console.log('\n📊 Summary:');
    console.log(`   application_id : ${application.id}`);
    console.log(`   report_id      : ${report.id}`);
    console.log(`   overall_score  : 72/100`);
    console.log(`   jd_match_score : 0.6478`);
    console.log(`   risk_score     : 0.144`);
    console.log(`   recommendation : proceed`);
    console.log(`   agents stored  : jd_matcher, risk_analyzer, consistency_checker, depth_analyzer, career_progression`);

    await tdb.destroy();
  } catch (err: any) {
    console.error('Seeding failed:', err.message);
    if (tdb) await tdb.destroy();
  } finally {
    await masterDb.destroy();
  }
}

seedAiResults();
