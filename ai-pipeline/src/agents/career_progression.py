"""
Agent 5: Career Progression Analyzer
LLM agent (Claude Sonnet) - analyzes career trajectory.

Responsibilities:
- Career trajectory classification (linear/pivot/lateral/stagnant/accelerated/fragmented)
- Domain consistency assessment
- Role progression analysis
- Alignment with JD requirements
- Experience relevance evaluation

Migrated from: nodes_llm.py::run_agent_4
Azure mapping: Agent 4 → Agent 5
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Tuple

logger = logging.getLogger(__name__)

# TODO: Import from src.llm.client once created
# from src.llm.client import make_llm_client, call_llm, extract_json_from_response
# from src.llm.fallback import validate_career_progression_output
# from src.agents.prompts import load_prompt
# from src.models.agent_result import AgentState, AgentStatus

# Temporary constants (will move to config)
MAX_RETRIES = 2  # Increased from 1: allows 3 total attempts (initial + 2 retries)
AGENT_MAX_TOKENS = 1500  # Increased from 1000 for detailed trajectory analysis
LLM_TIMEOUT_HEAVY = 180  # 3 minutes


# ══════════════════════════════════════════════════════════════════════════════
# VALIDATION
# ══════════════════════════════════════════════════════════════════════════════

def _validate_career_progression_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """
    Structural validation for Career Progression output.
    Returns (passed, correction_hint).
    
    Migrated from: _validate_agent4
    """
    issues = []

    cp = output.get("career_progression", {})
    valid_trajectories = {"linear", "accelerated", "lateral", "stagnant", "pivot", "fragmented"}
    traj = cp.get("trajectory", "")
    if traj not in valid_trajectories:
        issues.append(f"career_progression.trajectory='{traj}' invalid. Must be one of: {valid_trajectories}")
    if not cp.get("trajectory_evidence"):
        issues.append("career_progression.trajectory_evidence is empty — needs at least 1 data point.")
    summary = cp.get("summary", "")
    if len(summary.split()) < 10:
        issues.append(f"career_progression.summary too short ({len(summary.split())} words, min 10).")

    dc = output.get("domain_consistency", {})
    score = dc.get("score")
    if score is not None and not (0.0 <= float(score) <= 1.0):
        issues.append(f"domain_consistency.score={score} out of range.")
    if dc.get("level", "") not in ("coherent", "partial", "incoherent", ""):
        issues.append(f"domain_consistency.level='{dc.get('level')}' invalid.")

    risk = output.get("trajectory_risk", "")
    if risk not in ("low", "medium", "high"):
        issues.append(f"trajectory_risk='{risk}' must be low|medium|high.")

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)


# ══════════════════════════════════════════════════════════════════════════════
# MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_career_progression(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 5: Career Progression Analyzer
    
    Reads from state:
        - preprocessed_inputs: Dict with resume, job_description, transcript, parsed_timeline, etc.
    
    Returns:
        - agent_5_output: Career progression analysis
        - agent_5_status: Status (ok/max_retries_exceeded/failed)
        - agent_5_metadata: LLM metadata
        - timing: Dict with execution time
        - errors: List of errors (if any)
    
    Output schema:
        career_progression: Dict
            - trajectory: str (linear/accelerated/lateral/stagnant/pivot/fragmented)
            - trajectory_evidence: List[str] - Supporting data points
            - summary: str - Narrative summary (min 10 words)
            - avg_tenure_months: int - Average tenure per role
            - domain_changes: int - Number of domain switches
        role_history: List[Dict] - Chronological role progression
        domain_consistency: Dict
            - score: float 0-1 - How consistent the domain experience is
            - level: str (coherent/partial/incoherent)
            - alignment_with_jd: float 0-1 - How well domain aligns with JD
            - evidence: str - Supporting evidence
        experience_summary: Dict
            - total_years: int - Total years of experience
            - relevant_years: int - Years relevant to JD
            - seniority_match: str - How well seniority matches JD
            - reasoning: str - Explanation
        trajectory_risk: str (low/medium/high)
        confidence_score: float 0-1
        reasoning: str - Overall reasoning
        llm_metadata: Dict - LLM call metadata
    
    Migrated from: nodes_llm.py::run_agent_4
    State key mapping: agent_4_output → agent_5_output
    """
    agent_id = "career_progression"
    inputs: Dict[str, Any] = state.get("preprocessed_inputs", {})
    
    # Validate inputs
    if not isinstance(inputs, dict):
        logger.error(f"{agent_id}: preprocessed_inputs is {type(inputs).__name__}, not dict")
        return {
            "agent_5_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_career_progression",
                "error_type": "invalid_input_type",
                "message": f"preprocessed_inputs is {type(inputs).__name__}, expected dict"
            }],
        }

    if not inputs:
        logger.error(f"{agent_id}: preprocessed_inputs not in state")
        return {
            "agent_5_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_career_progression",
                "error_type": "missing_input",
                "message": "preprocessed_inputs not found in state"
            }],
        }

    # TODO: Load prompt from src/agents/prompts/career_progression.txt
    # system_prompt = load_prompt("career_progression")
    
    # Load system prompt
    from .prompts import load_prompt
    system_prompt = load_prompt("career_progression")
    
    # Get LLM model from environment or use default
    from ..llm.client import get_llm_model_for_agent, call_llm_with_json_response
    model = get_llm_model_for_agent("career_progression")
    
    # Retry loop with LLM calls
    correction_hint = ""
    retry_count = 0
    total_latency = 0
    total_input_tokens = 0
    total_output_tokens = 0
    parsed = None
    
    for attempt in range(MAX_RETRIES + 1):
        # Format human prompt with preprocessed inputs
        human_prompt = f"""
Resume:
{inputs["resume_text"]}

Job Description:
{inputs["job_description"]}

Timeline:
{inputs.get("timeline", "Not available")}

{correction_hint}

Please analyze the candidate's career progression and trajectory.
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
                temperature=0.1,  # Increased from 0.0 for slight variance while maintaining consistency
                timeout=180,  # Extended timeout
                max_retries=3
            )
            
            total_latency += metadata["latency_ms"]
            total_input_tokens += metadata["input_tokens"]
            total_output_tokens += metadata["output_tokens"]
            
            # Normalize output (fix enum deviations)
            from ..utils.validation import normalize_career_output, validate_career_output
            parsed = normalize_career_output(parsed)
            
            # Validate output
            passed, hint = validate_career_output(parsed)
            if passed:
                logger.info(f"{agent_id}: passed on attempt {attempt+1} ({metadata['latency_ms']}ms)")
                
                # Build final metadata
                final_metadata = {
                    "provider": metadata["provider"],
                    "model": metadata["model"],
                    "total_latency_ms": total_latency,
                    "total_input_tokens": total_input_tokens,
                    "total_output_tokens": total_output_tokens,
                    "retry_count": retry_count
                }
                
                # Inject metadata into output
                parsed["llm_metadata"] = final_metadata
                
                return {
                    "agent_5_output": parsed,
                    "agent_5_status": "ok",
                    "agent_5_metadata": final_metadata,
                    "timing": {"career_progression": total_latency},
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
        "career_progression": {
            "trajectory": "linear",
            "trajectory_evidence": ["max_retries_exceeded"],
            "summary": "Max retries exceeded — output degraded.",
            "avg_tenure_months": None,
            "domain_changes": 0
        },
        "role_history": [],
        "domain_consistency": {
            "score": 0.5,
            "level": "partial",
            "alignment_with_jd": 0.5,
            "evidence": "max_retries_exceeded"
        },
        "experience_summary": {
            "total_years": None,
            "relevant_years": None,
            "seniority_match": "unknown",
            "reasoning": "max_retries_exceeded"
        },
        "trajectory_risk": "medium",
        "confidence_score": 0.1,
        "reasoning": "Max retries exceeded — output degraded."
    }
    
    degraded_metadata = {
        "provider": "anthropic",
        "model": model,
        "total_latency_ms": total_latency,
        "total_input_tokens": total_input_tokens,
        "total_output_tokens": total_output_tokens,
        "retry_count": retry_count
    }
    degraded["llm_metadata"] = degraded_metadata
    
    return {
        "agent_5_output": degraded,
        "agent_5_status": "max_retries_exceeded",
        "agent_5_metadata": degraded_metadata,
        "timing": {"career_progression": total_latency},
    }


# ══════════════════════════════════════════════════════════════════════════════
# IMPLEMENTATION NOTES
# ══════════════════════════════════════════════════════════════════════════════

"""
TODO: Complete implementation after creating supporting modules:

1. Create src/llm/client.py with LLM client functions

2. Create src/agents/prompts/career_progression.txt with:
   - System prompt from prompts.py::AGENT_ROUTING["agent_4"]["system"]
   - Human prompt template from prompts.py::AGENT_ROUTING["agent_4"]["human"]

3. Update this file to:
   - Import from src.llm.client
   - Import from src.agents.prompts
   - Import from src.models.agent_result
   - Implement full retry loop with LLM calls
   - Add normalize_agent_output() call
   - Add proper error handling

TRAJECTORY TYPES (valid values):
- linear: Steady progression in same domain/role type
- accelerated: Rapid advancement (promotions, scope increases)
- lateral: Moves across similar-level roles
- stagnant: Little progression over time
- pivot: Significant career change (domain or role type)
- fragmented: Inconsistent pattern, multiple short stints

DOMAIN CONSISTENCY LEVELS:
- coherent: Strong, focused domain experience
- partial: Some domain consistency with gaps
- incoherent: Scattered across unrelated domains

TRAJECTORY RISK LEVELS:
- low: Stable, predictable progression
- medium: Some concerns (e.g., one pivot, moderate tenure)
- high: Multiple red flags (fragmented, short tenures, unclear progression)

SENIORITY MATCH VALUES:
- under_qualified: Below JD requirements
- appropriate: Matches JD level
- over_qualified: Exceeds JD requirements
- unknown: Cannot determine from available data

RETRY LOOP STRUCTURE:
```python
for attempt in range(MAX_RETRIES + 1):
    # Format human prompt
    human_prompt = format_prompt(inputs, correction_hint)
    
    # Call LLM
    raw, inp_tok, out_tok, latency_ms = await call_llm(
        llm, system_prompt, human_prompt,
        timeout=LLM_TIMEOUT_HEAVY
    )
    
    # Extract JSON
    parsed = extract_json_from_response(raw)
    
    # Normalize enums
    parsed, corrections = normalize_agent_output(parsed)
    
    # Validate
    passed, hint = _validate_career_progression_output(parsed)
    
    if passed:
        # Success - return result
        return {
            "agent_5_output": parsed,
            "agent_5_status": AgentStatus.OK,
            ...
        }
    
    # Failed validation - retry with correction hint
    correction_hint = f"\\nCORRECTION NEEDED: {hint}\\n"

# Max retries exceeded - return degraded output
return {
    "agent_5_output": degraded_output,
    "agent_5_status": AgentStatus.MAX_RETRIES_EXCEEDED,
    ...
}
```
"""
