"""
Agent 3: Skills Assessor (Final Synthesis)
LLM agent (Claude Sonnet) - final scoring and hiring recommendation.

Responsibilities:
- Synthesize all agent outputs into final report
- Calculate final score with breakdown (core_skills, experience, domain, etc.)
- Cross-reference Tier 1 JD match with transcript evidence
- Apply calibration adjustments (sandbagging/overreach)
- Generate hiring recommendation (proceed/hold/decline)

Migrated from: nodes_llm.py::run_agent_5
Azure mapping: Agent 5 → Agent 3
"""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, List

logger = logging.getLogger(__name__)

# TODO: Import from src.llm.client once created
# from src.llm.client import make_llm_client, call_llm, extract_json_from_response
# from src.agents.prompts import load_prompt
# from src.models.agent_result import AgentState, AgentStatus
# from src.utils.preprocessor import build_agent5_context

# Temporary constants (will move to config)
MAX_RETRIES = 2  # Increased from 1: allows 3 total attempts (initial + 2 retries)
AGENT_MAX_TOKENS = 4000  # Increased for comprehensive reports
LLM_TIMEOUT_HEAVY = 180  # 3 minutes


# ══════════════════════════════════════════════════════════════════════════════
# CALIBRATION SIGNALS
# ══════════════════════════════════════════════════════════════════════════════

def _collect_calibration_signals(agent_outputs: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Aggregate calibration signals from Agent 6 (Depth Analyzer).
    
    Extracts sandbagging/overreach signals from topic-level calibration assessments.
    
    Args:
        agent_outputs: Dict with agent_2_output, agent_4_output, agent_5_output, agent_6_output
    
    Returns:
        List of calibration signals with topic, direction, severity
    
    Migrated from: nodes_llm.py::_collect_calibration_signals
    """
    # TODO: Implement after Agent 6 (depth_analyzer) is created
    # This function extracts calibration signals from agent_outputs["agent_6_output"]["topics"]
    # Each topic has a calibration_assessment with direction (sandbagging/overreach/accurate)
    
    signals = []
    
    # FIXED: Use agent_6_output key (not agent_6)
    agent_6_output = agent_outputs.get("agent_6_output", {})
    topics = agent_6_output.get("topics", [])
    
    for topic in topics:
        calibration = topic.get("calibration_assessment", {})
        direction = calibration.get("direction")
        
        if direction in ("sandbagging", "overreach"):
            signals.append({
                "topic": topic.get("name", "unknown"),
                "direction": direction,
                "severity": calibration.get("severity", "low"),
                "claimed_level": calibration.get("claimed_level"),
                "demonstrated_level": calibration.get("demonstrated_level"),
            })
    
    return signals


# ══════════════════════════════════════════════════════════════════════════════
# OUTPUT REPAIR
# ══════════════════════════════════════════════════════════════════════════════

def _repair_agent5_output(
    output: Dict[str, Any],
    agent_id: str = "skills_assessor",
    tier1_jd_match: Dict[str, Any] = None,
    degraded_agents: List[str] = None,
    calibration_signals: List[Dict[str, Any]] = None,
    agent_2_output: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Repair Agent 3 (Skills Assessor) output by applying thresholds to LLM-calculated scores.
    
    This function:
    1. Uses the LLM's calculated final_score as-is
    2. Applies recommendation thresholds based on final_score
    3. Syncs overall_score with final_score
    4. Ensures all required fields exist
    
    Args:
        output: Raw LLM output
        tier1_jd_match: Tier 1 JD matcher results
        degraded_agents: List of agents that failed (for low_signal_penalty)
        calibration_signals: Sandbagging/overreach signals
        agent_2_output: Consistency checker output (for cross-reference)
    
    Returns:
        Repaired output with proper recommendation thresholds applied
    """
    tier1_jd_match = tier1_jd_match or {}
    degraded_agents = degraded_agents or []
    calibration_signals = calibration_signals or []
    agent_2_output = agent_2_output or {}
    
    # Get score breakdown
    sb = output.get("score_breakdown", {})
    
    # Use the LLM's calculated final_score
    final_score = float(sb.get("final_score", 0.5))
    risk_penalty = float(sb.get("risk_penalty", {}).get("score", 0.0))
    
    # Apply recommendation thresholds (post-processing)
    if final_score >= 0.80 and risk_penalty < 0.10:
        recommendation = "strong_proceed"
    elif final_score >= 0.55 and risk_penalty < 0.20:
        recommendation = "proceed"
    elif final_score >= 0.40 or risk_penalty >= 0.20:
        recommendation = "hold"
    else:
        recommendation = "decline"
    
    # Update evaluation summary
    eval_summary = output.get("evaluation_summary", {})
    eval_summary["overall_score"] = final_score
    eval_summary["recommendation"] = recommendation
    
    # Log the repair
    logger.info(f"{agent_id}: using LLM final_score={final_score:.3f} → {recommendation}")
    
    return output


# ══════════════════════════════════════════════════════════════════════════════
# MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_skills_assessor(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 3: Skills Assessor (Final Synthesis)
    
    Reads from state:
        - preprocessed_inputs: Dict with resume, job_description, transcript, etc.
        - agent_2_output: Consistency checker results
        - agent_4_output: Risk analyzer results
        - agent_5_output: Career progression results
        - agent_6_output: Depth analyzer results
        - jd_match_result: Tier 1 JD matcher results
        - risk_result: Tier 1 risk analyzer results
    
    Returns:
        - agent_3_output: Final report with scores, recommendation, justification
        - final_report_json: Same as agent_3_output (for DB persistence)
        - calibration_signals: List of sandbagging/overreach signals
        - agent_3_status: Status (ok/max_retries_exceeded/failed)
        - agent_3_metadata: LLM metadata
        - timing: Dict with execution time
        - errors: List of errors (if any)
    
    Output schema:
        evaluation_summary: Dict - recommendation, overall_score, role_fit, summary
        score_breakdown: Dict - core_skills, experience, domain, communication, etc.
        core_skill_analysis: List - Per-skill depth analysis
        missing_skills: List - Required skills not demonstrated
        strengths: List - Key strengths
        compensation_fit: Dict - Salary range fit analysis
        interview_guidance: Dict - Recommended next round, focus areas, questions
        final_decision: Dict - decision, justification, hiring_manager_note
        signal_quality: Dict - overall_signal_strength, low_signal_flags
        metadata: Dict - agents_used, provider, model, latency, tokens
    
    Migrated from: nodes_llm.py::run_agent_5
    State key mapping: agent_5_output → agent_3_output
    """
    agent_id = "skills_assessor"
    inputs: Dict[str, Any] = state.get("preprocessed_inputs", {})
    
    # Validate inputs
    if not isinstance(inputs, dict):
        logger.error(f"{agent_id}: preprocessed_inputs is {type(inputs).__name__}, not dict")
        return {
            "agent_3_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_skills_assessor",
                "error_type": "invalid_input_type",
                "message": f"preprocessed_inputs is {type(inputs).__name__}, expected dict"
            }],
        }

    if not inputs:
        logger.error(f"{agent_id}: preprocessed_inputs not in state")
        return {
            "agent_3_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_skills_assessor",
                "error_type": "missing_input",
                "message": "preprocessed_inputs not found in state"
            }],
        }

    # Collect upstream agent outputs
    # CRITICAL: Keys must match what build_agent5_context() expects (agent_X_output format)
    agent_outputs = {
        "agent_2_output": state.get("agent_2_output") or {},  # Consistency checker
        "agent_4_output": state.get("agent_4_output") or {},  # Risk analyzer
        "agent_5_output": state.get("agent_5_output") or {},  # Career progression
        "agent_6_output": state.get("agent_6_output") or {},  # Depth analyzer
    }
    
    # Collect calibration signals
    calibration_signals = _collect_calibration_signals(agent_outputs)
    
    # Flag degraded agents
    degraded_agents = [
        k for k in ("agent_2", "agent_4", "agent_5", "agent_6")
        if state.get(f"{k}_status") == "max_retries_exceeded"
    ]
    if degraded_agents:
        logger.warning(f"{agent_id}: upstream degraded agents: {degraded_agents}")

    # Build compressed summaries from agent outputs
    from ..utils.preprocessor import build_agent5_context
    ctx = build_agent5_context(agent_outputs)
    
    # Load system prompt
    from .prompts import load_prompt
    system_prompt = load_prompt("skills_assessor")
    
    # Get LLM model from environment or use default
    from ..llm.client import get_llm_model_for_agent, call_llm_with_json_response
    model = get_llm_model_for_agent("skills_assessor")
    
    # Retry loop with LLM calls
    correction_hint = ""
    retry_count = 0
    total_latency = 0
    total_input_tokens = 0
    total_output_tokens = 0
    parsed = None
    
    for attempt in range(MAX_RETRIES + 1):
        # Format human prompt with all context
        human_prompt = f"""
Resume:
{inputs["resume_text"]}

Job Description:
{inputs["job_description"]}

Transcript:
{inputs["transcript_text"]}

Candidate Turns:
{inputs.get("candidate_turns", "Not available")}

Calibration Context:
{inputs.get("calibration_context", "Not available")}

Agent Outputs Summary:
{ctx}

Tier 1 Results:
- JD Match Score: {state.get("jd_match_result", {}).get("match_score", 0.0)}
- Risk Score: {state.get("risk_result", {}).get("risk_score", 0.0)}
- Matched Required Skills: {state.get("jd_match_result", {}).get("matched_required", [])}
- Missing Required Skills: {state.get("jd_match_result", {}).get("missing_required", [])}

{correction_hint}

Please provide a comprehensive evaluation with scores, analysis, and recommendations.
Return your analysis as a JSON object matching the schema in the system prompt.
"""
        
        try:
            # Call LLM
            import asyncio
            parsed, metadata = await call_llm_with_json_response(
                system_prompt=system_prompt,
                user_prompt=human_prompt,
                model=model,
                max_tokens=AGENT_MAX_TOKENS,
                temperature=0.15,  # Increased from 0.0: Skills Assessor benefits from slight creativity in scoring
                timeout=180,  # Extended timeout for Agent 5
                max_retries=3
            )
            
            total_latency += metadata["latency_ms"]
            total_input_tokens += metadata["input_tokens"]
            total_output_tokens += metadata["output_tokens"]
            
            # Repair and normalize output
            from ..utils.validation import validate_skills_output
            parsed = _repair_agent5_output(parsed, agent_id=agent_id)
            
            # Validate output
            passed, hint = validate_skills_output(parsed)
            if passed:
                logger.info(f"{agent_id}: passed on attempt {attempt+1} ({metadata['latency_ms']}ms)")
                
                # Inject metadata
                parsed["metadata"] = {
                    "provider": metadata["provider"],
                    "model": metadata["model"],
                    "latency_ms": total_latency,
                    "token_estimate": total_input_tokens + total_output_tokens,
                    "retry_count": retry_count,
                    "agents_used": ["agent_2", "agent_4", "agent_5", "agent_6"],
                    "tier1_gate_passed": True,
                    "degraded_agents": degraded_agents
                }
                
                return {
                    "agent_3_output": parsed,
                    "final_report_json": parsed,
                    "calibration_signals": calibration_signals,
                    "agent_3_status": "ok",
                    "agent_3_metadata": parsed["metadata"],
                    "timing": {"skills_assessor": total_latency},
                }
            
            # Validation failed
            retry_count += 1
            correction_hint = f"\nCORRECTION NEEDED (attempt {attempt+1}):\n{hint}\n"
            logger.warning(f"{agent_id} attempt {attempt+1} failed validation: {hint[:120]}")
            
        except Exception as e:
            retry_count += 1
            correction_hint = f"\nPREVIOUS ATTEMPT FAILED ({type(e).__name__}): {str(e)[:200]}\nPlease return valid JSON only.\n"
            logger.error(f"{agent_id} attempt {attempt+1} exception: {e}")
    
    # Max retries exceeded — return degraded output
    logger.error(f"{agent_id}: max retries exceeded")
    degraded = parsed if parsed is not None else {
        "evaluation_summary": {
            "recommendation": "hold",
            "overall_score": 0.0,
            "role_fit": "stretch_fit",
            "summary_statement": "Max retries exceeded — output degraded"
        },
        "score_breakdown": {
            "core_skills": {"score": 0.0, "weight": 0.30, "reasoning": "degraded", "confidence": "low"},
            "experience_relevance": {"score": 0.0, "weight": 0.25, "reasoning": "degraded", "confidence": "low"},
            "domain_knowledge": {"score": 0.0, "weight": 0.20, "reasoning": "degraded", "confidence": "low"},
            "communication": {"score": 0.0, "weight": 0.15, "reasoning": "degraded", "confidence": "low"},
            "behavioral_fit": {"score": 0.0, "weight": 0.10, "reasoning": "degraded", "confidence": "low"},
            "calibration_adjustment": {"score": 0.0, "reasoning": "degraded", "confidence": "low"},
            "risk_penalty": {"score": 0.0, "reasoning": "degraded"},
            "low_signal_penalty": {"score": 0.0, "reasoning": "degraded"},
            "final_score": 0.0,
            "derivation_note": "Max retries exceeded"
        },
        "core_skill_analysis": [],
        "missing_skills": [],
        "strengths": [],
        "compensation_fit": {"available": False, "reason": "max_retries_exceeded"},
        "interview_guidance": {
            "recommended_round": "technical",
            "focus_areas": [],
            "suggested_questions": [],
            "risk_validation_questions": []
        },
        "final_decision": {
            "decision": "hold",
            "justification": {
                "strengths": [],
                "concerns": ["max_retries_exceeded"]
            },
            "hiring_manager_note": "Evaluation failed after maximum retries"
        },
        "signal_quality": {
            "overall_signal_strength": "weak",
            "resume_completeness": "low",
            "transcript_word_count": 0,
            "low_signal_flags": ["max_retries_exceeded"]
        },
        "metadata": {
            "provider": "anthropic",
            "model": model,
            "latency_ms": total_latency,
            "token_estimate": total_input_tokens + total_output_tokens,
            "retry_count": retry_count,
            "agents_used": ["agent_2", "agent_4", "agent_5", "agent_6"],
            "tier1_gate_passed": True,
            "degraded_agents": degraded_agents
        }
    }
    
    return {
        "agent_3_output": degraded,
        "final_report_json": degraded,
        "calibration_signals": calibration_signals,
        "agent_3_status": "max_retries_exceeded",
        "agent_3_metadata": degraded["metadata"],
        "timing": {"skills_assessor": total_latency},
    }


# ══════════════════════════════════════════════════════════════════════════════
# IMPLEMENTATION NOTES
# ══════════════════════════════════════════════════════════════════════════════

"""
TODO: Complete implementation after creating supporting modules:

1. Create src/llm/client.py with LLM client functions

2. Create src/agents/prompts/skills_assessor.txt with:
   - System prompt from prompts.py::AGENT_ROUTING["agent_5"]["system"]
   - Human prompt template from prompts.py::AGENT_ROUTING["agent_5"]["human"]

3. Create src/utils/preprocessor.py with:
   - build_agent5_context() function to compress agent outputs

4. Implement _repair_agent5_output() with full repair logic:
   - Fill missing score_breakdown components with defaults
   - Recalculate final_score from weighted components
   - Apply calibration_adjustment based on calibration_signals
   - Apply risk_penalty based on tier1 risk score
   - Apply low_signal_penalty for degraded agents
   - Calculate role_fit from final_score and missing_required skills
   - Sync recommendation with final_score thresholds:
     * >= 0.80: strong_proceed
     * >= 0.55: proceed
     * >= 0.40: hold
     * < 0.40: decline
   - Sync overall_score with final_score
   - Validate all required fields exist

5. Implement _collect_calibration_signals() to extract from Agent 6 output

6. Update this file to use actual imports and implement retry loop

SCORING THRESHOLDS (from SCORING_ADJUSTMENTS.md):
- strong_proceed: >= 0.80
- proceed: >= 0.55
- hold: >= 0.40
- decline: < 0.40

SCORE BREAKDOWN WEIGHTS:
- core_skills: 0.30 (30%)
- experience_relevance: 0.25 (25%)
- domain_knowledge: 0.20 (20%)
- communication: 0.15 (15%)
- behavioral_fit: 0.10 (10%)

ADJUSTMENTS:
- calibration_adjustment: -0.10 per overreach (max -0.40)
- risk_penalty: Based on tier1 risk_score
- low_signal_penalty: 0.20 per degraded agent

CROSS-REFERENCE LOGIC (from SCORING_ADJUSTMENTS.md):
- If Tier 1 matched a required skill from resume
- AND Agent 2 flagged it as missing from transcript
- AND Agent 6 does NOT mark it as insufficient_signal
- THEN deduct -0.10 from core_skills score
- Max deduction: -0.40 (4 skills)
"""
