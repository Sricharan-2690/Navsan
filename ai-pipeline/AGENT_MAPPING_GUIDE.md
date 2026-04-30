# Agent Mapping & Architecture Guide

## Overview

This document provides a complete mapping between the **legacy agent numbering system** (Agent 1-6) and the **new human-readable aliases** used in Stage 2 output format. This guide helps developers understand both old code references and new API responses.

---

## Quick Reference: Agent Number → Human-Readable Alias

| Legacy Name | Agent Number | New Alias | Primary Function |
|-------------|--------------|-----------|------------------|
| JD Matcher | Agent 1 | `jd_matcher_output` | Skill matching & semantic similarity |
| Depth Analyzer | Agent 6 | `depth_analyzer_output` | Topic depth & calibration signals |
| Consistency Checker | Agent 2 | `consistency_checker_output` | Resume vs transcript consistency |
| Risk Analyzer | Agent 4 | `risk_analyzer_output` | Credibility & risk assessment |
| Career Progression | Agent 5 | `career_progression_output` | Career trajectory analysis |
| Skills Assessor | Agent 3 | `skills_assessor_output` | Final synthesis & scoring |

---

## Detailed Agent Descriptions

### Agent 1: JD Matcher → `jd_matcher_output`

**File:** `src/agents/jd_matcher.py`

**Purpose:** First-pass skill matching and semantic similarity analysis between resume and job description.

**Key Responsibilities:**
- Extract required and optional skills from job description
- Calculate semantic similarity using SBERT embeddings
- Compute skill coverage scores
- Determine if candidate meets minimum threshold

**Output Fields:**
- `match_score`: Overall match score (0.0 - 1.0)
- `resume_similarity`: Semantic similarity score
- `skill_coverage`: Percentage of required skills matched
- `required_skills_matched`: List of matched required skills
- `required_skills_missing`: List of missing required skills
- `optional_skills_matched`: List of matched optional skills

**Internal State Keys (Legacy):**
- `agent_1_output`
- `agent_1_status`
- `agent_1_metadata`

**Stage 2 Output Key (New):**
- `jd_matcher_output`

---

### Agent 6: Depth Analyzer → `depth_analyzer_output`

**File:** `src/agents/depth_analyzer.py`

**Purpose:** Analyze depth of knowledge demonstrated in interview transcript for each technical topic.

**Key Responsibilities:**
- Assess depth level per topic (shallow, adequate, deep, insufficient_signal)
- Calculate raw and calibrated depth scores
- Generate calibration signals (sandbagging vs overreach)
- Compare claimed expertise vs demonstrated knowledge
- Provide evidence quotes and reasoning

**Output Fields:**
- `topics[]`: Array of topic analyses
  - `name`: Topic name
  - `depth_level`: shallow | adequate | deep | insufficient_signal
  - `raw_depth_score`: Score before calibration (0.0 - 1.0)
  - `calibrated_depth_score`: Score after calibration adjustment
  - `confidence_score`: Confidence in the assessment
  - `evidence`: Transcript quotes and reasoning
  - `signals`: Technical specificity and clarity indicators
  - `calibration_assessment`:
    - `claimed_level`: Self-assessed level (beginner/intermediate/advanced/expert)
    - `demonstrated_level`: Actual demonstrated level
    - `question_difficulty`: Question difficulty (easy/medium/hard)
    - `direction`: sandbagging | accurate | overreach
    - `severity`: low | medium | high
    - `reasoning`: Explanation of calibration gap
- `behavioral_assessment`: Problem-solving and communication analysis
- `overall_depth`: Average depth across all topics
- `calibrated_overall_depth`: Calibrated average depth

**Calibration Signals:**
- **Sandbagging**: Candidate understated their expertise (claimed < demonstrated)
- **Overreach**: Candidate overstated their expertise (claimed > demonstrated)
- **Accurate**: Claimed level matches demonstrated level

**Internal State Keys (Legacy):**
- `agent_6_output`
- `agent_6_status`
- `agent_6_metadata`

**Stage 2 Output Key (New):**
- `depth_analyzer_output`

**Special Note:** This agent was historically called "Agent 2" in some early documentation but is implemented as Agent 6 in the codebase.

---

### Agent 2: Consistency Checker → `consistency_checker_output`

**File:** `src/agents/consistency_checker.py`

**Purpose:** Verify consistency between resume claims and interview transcript responses.

**Key Responsibilities:**
- Cross-reference resume experience with interview answers
- Identify discrepancies in timelines, roles, or technical claims
- Flag potential red flags or inconsistencies
- Calculate credibility score

**Output Fields:**
- `consistency_flags[]`: Array of identified inconsistencies
  - `category`: Type of inconsistency (timeline/technical/role/experience)
  - `severity`: low | medium | high
  - `resume_claim`: What the resume states
  - `transcript_evidence`: What the interview revealed
  - `reasoning`: Explanation of the discrepancy
- `credibility_score`: Overall consistency score (0.0 - 1.0)
- `overall_assessment`: Summary of consistency analysis
- `red_flags_count`: Number of high-severity flags

**Internal State Keys (Legacy):**
- `agent_2_output`
- `agent_2_status`
- `agent_2_metadata`

**Stage 2 Output Key (New):**
- `consistency_checker_output`

---

### Agent 3/4: Risk Analyzer → `risk_analyzer_output`

**File:** `src/agents/risk_analyzer.py`

**Purpose:** Two-tier risk assessment combining rule-based and LLM-based analysis.

**Architecture:**
- **Tier 1 (Rule-based)**: Fast heuristic checks for obvious red flags
- **Tier 2 (LLM-based)**: Deep semantic analysis of credibility issues

**Key Responsibilities:**
- Detect buzzword density and vague language
- Identify overstatements and exaggerations
- Assess response authenticity
- Calculate overall risk score
- Determine gate decision (RUN_LLM vs SKIP_LLM)

**Output Fields:**
- `risk_score`: Overall risk score (0.0 - 1.0, lower is better)
- `risk_signals[]`: Array of detected risk indicators
  - `type`: Type of risk (buzzword/vague/overstatement/inconsistency)
  - `severity`: low | medium | high
  - `description`: What was detected
  - `evidence`: Supporting evidence
- `tier1_score`: Rule-based risk score
- `tier2_score`: LLM-based risk score (if tier 2 ran)
- `credibility_assessment`: Overall credibility evaluation

**Gate Logic:**
- **SKIP_LLM**: High risk or very low match → fast reject
- **RUN_LLM**: Borderline or passing → full agent pipeline

**Internal State Keys (Legacy):**
- `agent_3_output` (Tier 1 rule-based)
- `agent_4_output` (Tier 2 LLM-based)
- `agent_3_status` / `agent_4_status`
- `agent_3_metadata` / `agent_4_metadata`

**Stage 2 Output Key (New):**
- `risk_analyzer_output` (merged Tier 1 + Tier 2)

**Special Note:** Risk Analyzer spans both Agent 3 and Agent 4 internally but outputs as a single unified `risk_analyzer_output` in Stage 2.

---

### Agent 5: Career Progression → `career_progression_output`

**File:** `src/agents/career_progression.py`

**Purpose:** Analyze career trajectory, growth patterns, and role progression.

**Key Responsibilities:**
- Parse career timeline from resume
- Assess progression logic (promotions, role changes, skill growth)
- Calculate domain coherence and experience relevance
- Identify career gaps or red flags
- Evaluate alignment with target role

**Output Fields:**
- `total_experience_years`: Total years of professional experience
- `relevant_experience_years`: Years relevant to target role
- `progression_pattern`: linear | accelerated | lateral | declining | mixed
- `domain_coherence`: Consistency within domain (0.0 - 1.0)
- `role_fit`: underqualified | exact_fit | overqualified
- `career_highlights[]`: Notable achievements or transitions
- `concerns[]`: Career gaps, frequent job changes, etc.
- `trajectory_assessment`: Overall career trajectory evaluation

**Internal State Keys (Legacy):**
- `agent_5_output`
- `agent_5_status`
- `agent_5_metadata`

**Stage 2 Output Key (New):**
- `career_progression_output`

---

### Agent 3: Skills Assessor → `skills_assessor_output`

**File:** `src/agents/skills_assessor.py`

**Purpose:** Final synthesis agent that combines all previous agent outputs into a comprehensive evaluation and recommendation.

**Key Responsibilities:**
- Synthesize outputs from all other agents
- Calculate weighted overall score
- Generate final recommendation (proceed/hold/decline)
- Provide justification with strengths and concerns
- Create structured final report

**Output Fields:**
- `recommendation`: proceed | hold | decline
- `overall_score`: Final weighted score (0.0 - 1.0)
- `score_breakdown`: Detailed component scores
  - `core_skills`: Skill match score
  - `experience_relevance`: Career fit score
  - `domain_knowledge`: Depth score
  - `communication`: Communication quality score
  - `behavioral_fit`: Behavioral assessment score
  - `calibration_adjustment`: Penalty for overreach/sandbagging
  - `risk_penalty`: Penalty for credibility issues
  - `low_signal_penalty`: Penalty for insufficient data
- `justification`: Detailed reasoning with strengths and concerns
- `core_skill_analysis[]`: Per-skill evaluation
- `key_strengths[]`: Top positive factors
- `key_concerns[]`: Top concerns or red flags

**Internal State Keys (Legacy):**
- `agent_3_output`
- `agent_3_status`
- `agent_3_metadata`

**Stage 2 Output Key (New):**
- `skills_assessor_output`

**Special Note:** Skills Assessor is labeled as "Agent 3" in the codebase but runs last in the pipeline sequence. It's the final synthesis agent.

---

## Pipeline Execution Order

Despite the numbering, agents execute in this order:

```
1. JD Matcher (Agent 1)           → jd_matcher_output
2. Risk Analyzer Tier 1 (Agent 3) → risk_analyzer_output (partial)
   ↓
   [GATE DECISION: RUN_LLM or SKIP_LLM]
   ↓
3. Preprocessor                    → Prepares calibration data
4. Consistency Checker (Agent 2)  → consistency_checker_output
5. Risk Analyzer Tier 2 (Agent 4) → risk_analyzer_output (complete)
6. Career Progression (Agent 5)   → career_progression_output
7. Depth Analyzer (Agent 6)       → depth_analyzer_output
8. Skills Assessor (Agent 3)      → skills_assessor_output (final synthesis)
```

---

## Stage 2 Output Format

### Top-Level Structure

```json
{
  "stage": 2,
  "processing_uuid": "unique-uuid",
  "gate_decision": "RUN_LLM" | "SKIP_LLM",
  "pipeline_status": "AGENTSTATUS.OK" | "AGENTSTATUS.FAILED",
  
  "jd_matcher_output": { /* Agent 1 output */ },
  "consistency_checker_output": { /* Agent 2 output */ },
  "skills_assessor_output": { /* Agent 3 output */ },
  "risk_analyzer_output": { /* Agent 3/4 output */ },
  "career_progression_output": { /* Agent 5 output */ },
  "depth_analyzer_output": { /* Agent 6 output */ },
  
  "final_report_json": { /* Synthesized report */ },
  "calibration_signals": [ /* Top-level calibration summary */ ],
  "jd_match_result": { /* Top-level JD match summary */ },
  "risk_result": { /* Top-level risk summary */ },
  
  "timing": { /* Performance metrics */ },
  "db_report_id": ""
}
```

### Key Changes from Legacy Format

**Old (Internal State):**
```json
{
  "agent_1_output": { ... },
  "agent_2_output": { ... },
  "agent_3_output": { ... },
  "agent_4_output": { ... },
  "agent_5_output": { ... },
  "agent_6_output": { ... }
}
```

**New (Stage 2 Output):**
```json
{
  "jd_matcher_output": { ... },
  "consistency_checker_output": { ... },
  "skills_assessor_output": { ... },
  "risk_analyzer_output": { ... },
  "career_progression_output": { ... },
  "depth_analyzer_output": { ... }
}
```

---

## Calibration System

### What is Calibration?

Calibration compares a candidate's **self-assessed expertise** with their **demonstrated knowledge** in the interview.

### Data Sources

1. **Self-Assessment** (`candidate_self_assessment`):
   - Extracted from pre-interview form or questionnaire
   - Format: `{ "Topic Name": "beginner|intermediate|advanced|expert" }`
   - Example: `{ "Distributed Systems": "expert", "AWS": "advanced" }`

2. **Question Difficulty** (`question_difficulty_map`):
   - Difficulty level of each interview question
   - Format: `{ "Topic Name": "easy|medium|hard" }`
   - Example: `{ "Distributed Systems": "hard", "AWS": "medium" }`

3. **Demonstrated Level** (from Agent 6 analysis):
   - Actual depth shown in interview responses
   - Levels: `shallow`, `adequate`, `deep`, `insufficient_signal`

### Calibration Directions

- **Sandbagging**: Claimed level < Demonstrated level (understated expertise)
- **Accurate**: Claimed level ≈ Demonstrated level (honest self-assessment)
- **Overreach**: Claimed level > Demonstrated level (overstated expertise)

### Calibration Severity

- **Low**: Minor mismatch, not concerning
- **Medium**: Noticeable gap, worth noting
- **High**: Significant discrepancy, red flag

### Where to Find Calibration Data

**Detailed (per-topic):**
```json
depth_analyzer_output.topics[].calibration_assessment: {
  "claimed_level": "expert",
  "demonstrated_level": "adequate",
  "question_difficulty": "medium",
  "direction": "overreach",
  "severity": "medium",
  "reasoning": "..."
}
```

**Summary (top-level):**
```json
calibration_signals: [
  {
    "topic": "AWS",
    "direction": "overreach",
    "severity": "medium",
    "claimed_level": "advanced",
    "demonstrated_level": "adequate"
  }
]
```

---

## Code Architecture

### Key Files

```
ai-pipeline/
 src/
    agents/
       orchestrator.py          # Main pipeline orchestrator
       jd_matcher.py            # Agent 1
       consistency_checker.py   # Agent 2
       skills_assessor.py       # Agent 3 (final synthesis)
       risk_analyzer.py         # Agent 3/4 (tier 1 + tier 2)
       career_progression.py    # Agent 5
       depth_analyzer.py        # Agent 6
       prompts/                 # LLM prompts for each agent
   
    routers/
       analyze.py               # POST /analyze (Stage 2)
       screen.py                # POST /screen (Stage 1)
       health.py                # Health check endpoints
   
    services/
       processor.py             # Async processing logic
       task_manager.py          # Background task management
       callback_client.py       # Callback delivery to backend
   
    utils/
       input_adapter.py         # Stage 2 input conversion
       validation.py            # Output validation
   
    models/                      # Pydantic models
    llm/                         # LLM client (Anthropic)
    config/                      # Settings and configuration
    app.py                       # FastAPI application

 tests/
    test_agents/
        test_data/               # Test JSON files
        run_test.py              # Test runner

 run_all_tests.py                 # Batch test script
```

### Orchestrator Flow

**File:** `src/agents/orchestrator.py`

The orchestrator manages the entire pipeline:

1. **Load Payload**: Parse input data
2. **Run JD Matcher**: Agent 1 skill matching
3. **Run Risk Tier 1**: Agent 3 rule-based risk
4. **Gate Decision**: Determine if full pipeline should run
5. **Run Preprocessor**: Extract calibration data and prepare inputs
6. **Run Parallel Agents**: Agents 2, 4, 5, 6 (consistency, risk tier 2, career, depth)
7. **Run Skills Assessor**: Agent 3 final synthesis
8. **Assemble Report**: Combine all outputs
9. **Return Stage 2 Format**: Convert to human-readable aliases

---

## Input Adapter

**File:** `src/utils/input_adapter.py`

Converts Stage 2 backend format to internal format:

**Stage 2 Input (from backend):**
```json
{
  "stage": 2,
  "processingUuid": "uuid",
  "tenantId": "tenant-123",
  "tenantDbName": "db_name",
  "jobId": "job-456",
  "audioBlobUrl": "https://...",
  "callbackUrl": "https://...",
  "nonSensitiveData": {
    "summary": "...",
    "skills": [...],
    "experience": [...],
    "projects": [...],
    "education": [...]
  },
  "formData": { ... },
  "jobDescription": "...",
  "transcript": {
    "questions": [...]
  }
}
```

**Internal Format (for agents):**
```json
{
  "application_id": "uuid",
  "resume": {
    "summary": "...",
    "skills": [...],
    "experience": [...],
    "projects": [...],
    "education": [...]
  },
  "job_description": "...",
  "transcript": {
    "questions": [...]
  },
  "self_assessment": { ... },
  "question_difficulty": { ... }
}
```

---

## Testing

### Run Single Test

```bash
cd ai-pipeline
python src/tests/test_agents/run_test.py test1.json
```

### Run All Tests

```bash
cd ai-pipeline
python run_all_tests.py
```

### Test Files

Located in `src/tests/test_agents/test_data/`:
- `test1.json` - Senior Backend Engineer (6 years, expert claims)
- `test2.json` - Mid-level candidate
- `test3.json` - QA Engineer
- `test4.json` - Frontend Developer
- `test5.json` - Full-stack Developer
- `test6.json` - DevOps Engineer
- `test7.json` - Gate reject case (invalid self-assessment)
- `test8.json` - Junior candidate
- `test9.json` - Senior candidate with overreach

### Verify Calibration Signals

After running a test, check the result file:

```bash
# Check top-level calibration signals
cat result_test1.json | grep -A 20 "calibration_signals"

# Check detailed per-topic calibration
cat result_test1.json | grep -A 10 "calibration_assessment"
```

---

## Common Debugging Scenarios

### Issue: Agent output is missing in Stage 2 response

**Check:**
1. Is the agent running successfully? Check `agent_X_status` in logs
2. Is the output being mapped correctly in orchestrator?
3. Look for the internal key (`agent_X_output`) in state before final mapping

### Issue: Calibration signals show `claimed_level: null`

**Root Cause:** Preprocessor didn't extract or pass `candidate_self_assessment` to Agent 6.

**Fix:** Ensure `run_preprocessor()` extracts self-assessment and includes it in `preprocessed_inputs`.

**Verify:**
```python
# In orchestrator.py, check preprocessor output
logger.info(f"Preprocessor calibration topics: {len(inputs.get('candidate_self_assessment', {}))}")
```

### Issue: Gate always returns SKIP_LLM

**Check:**
1. JD match score threshold (default: 0.4)
2. Risk score threshold (default: 0.7)
3. Gate logic in `risk_analyzer.py`

### Issue: Callback fails with 404

**Check:**
1. Is `callbackUrl` in the request payload?
2. Is callback client using request-specific URL (not env `CALLBACK_URL`)?
3. Is the callback endpoint reachable?

---

## Environment Variables

```bash
# LLM Configuration
ANTHROPIC_API_KEY=your-api-key
LLM_MODEL_AGENT_1=claude-sonnet-4-20250514
LLM_MODEL_AGENT_2=claude-sonnet-4-20250514
LLM_MODEL_AGENT_3=claude-sonnet-4-20250514
LLM_MODEL_AGENT_4=claude-sonnet-4-20250514
LLM_MODEL_AGENT_5=claude-sonnet-4-20250514
LLM_MODEL_AGENT_6=claude-sonnet-4-20250514

# Callback Configuration
CALLBACK_URL=https://fallback-callback-url.com/callback
CALLBACK_SHARED_SECRET=your-shared-secret-min-32-chars
CALLBACK_TIMEOUT=30
CALLBACK_MAX_RETRIES=3

# Database (optional)
DATABASE_URL=postgresql://user:pass@host:5432/dbname

# Server
PORT=8000
LOG_LEVEL=INFO
MAX_CONCURRENT_TASKS=10
```

---

## API Endpoints

### Stage 2: Full Analysis

```http
POST /analyze
POST /api/v1/analyze
```

Both endpoints are equivalent (root-level alias for backward compatibility).

**Request:**
```json
{
  "stage": 2,
  "processingUuid": "unique-uuid",
  "callbackUrl": "https://backend.com/callback",
  "tenantId": "tenant-123",
  "tenantDbName": "db_name",
  "jobId": "job-456",
  "audioBlobUrl": "https://...",
  "nonSensitiveData": { ... },
  "formData": { ... },
  "jobDescription": "...",
  "transcript": { ... }
}
```

**Response (202 Accepted):**
```json
{
  "processing_uuid": "unique-uuid",
  "status": "accepted",
  "message": "Stage 2 analysis request accepted for processing",
  "estimated_completion_seconds": 120
}
```

**Callback (sent after processing):**
```json
{
  "stage": 2,
  "processing_uuid": "unique-uuid",
  "gate_decision": "RUN_LLM",
  "pipeline_status": "AGENTSTATUS.OK",
  "jd_matcher_output": { ... },
  "consistency_checker_output": { ... },
  "skills_assessor_output": { ... },
  "risk_analyzer_output": { ... },
  "career_progression_output": { ... },
  "depth_analyzer_output": { ... },
  "final_report_json": { ... },
  "calibration_signals": [ ... ],
  "timing": { ... }
}
```

### Health Checks

```http
GET /healthz      # Basic health check
GET /readyz       # Readiness check
```

---

## Migration Guide: Old Code → New Code

### If you see `agent_1_output` in old code:

**Replace with:** `jd_matcher_output`

```python
# Old
match_score = state["agent_1_output"]["match_score"]

# New
match_score = result["jd_matcher_output"]["match_score"]
```

### If you see `agent_2_output` in old code:

**Replace with:** `consistency_checker_output`

```python
# Old
credibility = state["agent_2_output"]["credibility_score"]

# New
credibility = result["consistency_checker_output"]["credibility_score"]
```

### If you see `agent_3_output` (synthesis) in old code:

**Replace with:** `skills_assessor_output`

```python
# Old
recommendation = state["agent_3_output"]["recommendation"]

# New
recommendation = result["skills_assessor_output"]["recommendation"]
```

### If you see `agent_3_output` or `agent_4_output` (risk) in old code:

**Replace with:** `risk_analyzer_output`

```python
# Old
risk_score = state["agent_3_output"]["risk_score"]

# New
risk_score = result["risk_analyzer_output"]["risk_score"]
```

### If you see `agent_5_output` in old code:

**Replace with:** `career_progression_output`

```python
# Old
experience_years = state["agent_5_output"]["total_experience_years"]

# New
experience_years = result["career_progression_output"]["total_experience_years"]
```

### If you see `agent_6_output` in old code:

**Replace with:** `depth_analyzer_output`

```python
# Old
overall_depth = state["agent_6_output"]["overall_depth"]

# New
overall_depth = result["depth_analyzer_output"]["overall_depth"]
```

---

## Glossary

- **Stage 1**: Initial screening (fast, rule-based)
- **Stage 2**: Full analysis (all 6 agents, LLM-powered)
- **Gate Decision**: RUN_LLM (proceed to full pipeline) or SKIP_LLM (fast reject)
- **Calibration**: Comparison of claimed vs demonstrated expertise
- **Sandbagging**: Understating one's abilities
- **Overreach**: Overstating one's abilities
- **Processing UUID**: Unique identifier for each analysis request
- **Callback URL**: Endpoint where results are sent after processing
- **Tier 1 Risk**: Rule-based heuristic risk assessment
- **Tier 2 Risk**: LLM-based semantic risk assessment
- **SBERT**: Sentence-BERT, used for semantic similarity
- **Degraded Output**: Fallback output when LLM fails after max retries

---

## Support & Troubleshooting

### Clear Python Cache

```bash
Get-ChildItem -Path ai-pipeline -Recurse -Filter "__pycache__" | Remove-Item -Recurse -Force
```

### View Logs

```bash
# Server logs show processing flow
tail -f logs/ai-pipeline.log

# Or check console output when running tests
python src/tests/test_agents/run_test.py test1.json
```

### Common Error Messages

**"claimed_level is null"**
- Preprocessor didn't extract self-assessment data
- Check that input includes `self_assessment` field

**"Gate decision: SKIP_LLM"**
- Match score too low or risk score too high
- Check JD match threshold and risk thresholds

**"Callback failed with status 404"**
- Callback URL is incorrect or unreachable
- Verify ngrok tunnel is running

**"Max retries exceeded"**
- LLM failed to return valid JSON after 3 attempts
- Check LLM API key and model availability
- Review agent prompt for clarity

---

## Version History

- **v2.0.0** (2026-04-29): Stage 2 format with human-readable aliases
- **v1.5.0** (2026-04-28): Calibration bug fix (claimed_level population)
- **v1.4.0** (2026-04-28): Ngrok integration with request-specific callbacks
- **v1.3.0** (2026-04-27): Input adapter for Stage 2 backend format
- **v1.2.0** (2026-04-26): Async processing with task manager
- **v1.1.0** (2026-04-25): Two-tier risk analyzer
- **v1.0.0** (2026-04-20): Initial 6-agent pipeline

---

## Contributing

When adding new features:

1. Update agent files in `src/agents/`
2. Update orchestrator if pipeline flow changes
3. Update this README with new mappings
4. Add test cases in `src/tests/test_agents/test_data/`
5. Run full test suite: `python run_all_tests.py`
6. Update API documentation if endpoints change

---

**Last Updated:** 2026-04-29  
**Maintained By:** AI Pipeline Team
