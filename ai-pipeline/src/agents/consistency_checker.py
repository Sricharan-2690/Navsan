"""
Agent 2: Consistency Checker
LLM agent (Claude Sonnet) - analyzes resume vs transcript consistency.

Responsibilities:
- Identify resume claims missing from transcript
- Detect contradictions between resume and interview
- Flag vague/unverifiable claims
- Generate follow-up probes for missing evidence

Migrated from: nodes_llm.py::run_agent_1
Azure mapping: Agent 1 → Agent 2
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Tuple

logger = logging.getLogger(__name__)

# TODO: Import from src.llm.client once created
# from src.llm.client import make_llm_client, call_llm, extract_json_from_response
# from src.llm.fallback import validate_consistency_checker_output
# from src.agents.prompts import load_prompt
# from src.models.agent_result import AgentState, AgentStatus

# Temporary constants (will move to config)
MAX_RETRIES = 2  # Increased from 1: allows 3 total attempts (initial + 2 retries)
AGENT_MAX_TOKENS = 2200
LLM_TIMEOUT_AGENT_1 = 180  # 3 minutes


# ══════════════════════════════════════════════════════════════════════════════
# VALIDATION
# ══════════════════════════════════════════════════════════════════════════════

def _validate_consistency_checker_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """
    Structural validation for Consistency Checker output.
    Returns (passed, correction_hint).
    
    Migrated from: _validate_agent1
    """
    issues = []

    inconsistencies = output.get("inconsistencies", [])
    if len(inconsistencies) > 6:
        issues.append(f"Too many inconsistencies ({len(inconsistencies)}), max is 6.")

    valid_types = {"contradiction", "exaggeration", "timeline_mismatch", "omission", "self_assessment_mismatch", "missing_claims"}
    for i, flag in enumerate(inconsistencies):
        t = flag.get("type", "")
        if t not in valid_types:
            issues.append(f"inconsistencies[{i}].type='{t}' is not valid. Must be one of: {valid_types}")
        if not flag.get("resume_quote", "").strip():
            issues.append(f"inconsistencies[{i}].resume_quote is empty — required for all types.")
        tq = flag.get("transcript_quote", "")
        # For omission, transcript_quote is optional (may be null if candidate gave no response)
        if t == "omission" and tq and tq not in [None, "", "null", "None"]:
            if "→" not in tq and "->" not in tq:
                issues.append(
                    f"inconsistencies[{i}].transcript_quote for omission, if provided, must contain "
                    f"'[interviewer question] → [candidate response]' format."
                )
        # For other types, transcript_quote is required
        elif t != "omission" and not tq:
            issues.append(f"inconsistencies[{i}].transcript_quote is required for type '{t}'.")
        # Catch meta-comments in transcript_quote
        meta = ("not mentioned", "did not mention", "no mention", "not discussed", "wasn't mentioned")
        if tq and any(m in tq.lower() for m in meta):
            issues.append(
                f"inconsistencies[{i}].transcript_quote looks like a meta-comment rather than "
                f"a verbatim quote. Use null or the actual evasive response text."
            )
        sev = flag.get("severity", "")
        if sev not in ("low", "medium", "high"):
            issues.append(f"inconsistencies[{i}].severity='{sev}' invalid.")

    for i, probe in enumerate(output.get("areas_to_probe", [])):
        q = probe.get("suggested_question", "")
        if not q.strip().endswith("?"):
            issues.append(f"areas_to_probe[{i}].suggested_question must end with '?'")
        if len(q.split()) < 6:
            issues.append(f"areas_to_probe[{i}].suggested_question is too short (<6 words).")

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)


# ══════════════════════════════════════════════════════════════════════════════
# MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_consistency_checker(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 2: Consistency & Probe Analyzer
    
    Reads from state:
        - preprocessed_inputs: Dict with resume, job_description, transcript, etc.
        - extracted_topics: List of topics to analyze
    
    Returns:
        - agent_2_output: Consistency analysis with inconsistencies, probes, evidence_map
        - agent_2_status: Status (ok/max_retries_exceeded/failed)
        - agent_2_metadata: LLM metadata (provider, model, tokens, latency)
        - timing: Dict with execution time
        - errors: List of errors (if any)
    
    Output schema:
        inconsistencies: List[Dict] - Detected inconsistencies
        areas_to_probe: List[Dict] - Follow-up questions
        evidence_map: Dict - verified_claims, missing_claims, contradictions
        signal_quality: Dict - transcript_coverage, limiting_factors
        confidence_score: float - Overall confidence
        reasoning: str - Explanation
        llm_metadata: Dict - LLM call metadata
    
    Migrated from: nodes_llm.py::run_agent_1
    State key mapping: agent_1_output → agent_2_output
    """
    agent_id = "consistency_checker"
    inputs: Dict[str, Any] = state.get("preprocessed_inputs", {})
    
    # Debug: Log available keys
    logger.info(f"{agent_id}: preprocessed_inputs keys: {list(inputs.keys()) if inputs else 'None'}")
    
    # Validate inputs
    if not isinstance(inputs, dict):
        logger.error(f"{agent_id}: preprocessed_inputs is {type(inputs).__name__}, not dict")
        return {
            "agent_2_status": "failed",  # TODO: Use AgentStatus.FAILED
            "errors": [{
                "agent_id": agent_id,
                "function": "run_consistency_checker",
                "error_type": "invalid_input_type",
                "message": f"preprocessed_inputs is {type(inputs).__name__}, expected dict"
            }],
        }

    if not inputs:
        logger.error(f"{agent_id}: preprocessed_inputs not in state")
        return {
            "agent_2_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_consistency_checker",
                "error_type": "missing_input",
                "message": "preprocessed_inputs not found in state"
            }],
        }

    # TODO: Load prompt from src/agents/prompts/consistency_checker.txt
    # system_prompt = load_prompt("consistency_checker")
    
    # Load system prompt
    from .prompts import load_prompt
    system_prompt = load_prompt("consistency_checker")
    
    # Get LLM model from environment or use default
    from ..llm.client import get_llm_model_for_agent, call_llm_with_json_response
    model = get_llm_model_for_agent("consistency_checker")
    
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

Transcript:
{inputs["transcript_text"]}

Candidate Turns:
{inputs.get("candidate_turns", "Not available")}

Calibration Context:
{inputs.get("calibration_context", "Not available")}

{correction_hint}

Please analyze the consistency between the resume and interview transcript, and identify areas to probe further.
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
                timeout=180,  # Extended timeout for Agent 1
                max_retries=3
            )
            
            total_latency += metadata["latency_ms"]
            total_input_tokens += metadata["input_tokens"]
            total_output_tokens += metadata["output_tokens"]
            
            # Normalize output (fix enum deviations)
            from ..utils.validation import normalize_consistency_output, validate_consistency_output
            parsed = normalize_consistency_output(parsed)
            
            # Validate output
            passed, hint = validate_consistency_output(parsed)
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
                    "agent_2_output": parsed,
                    "agent_2_status": "ok",
                    "agent_2_metadata": final_metadata,
                    "timing": {"consistency_checker": total_latency},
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
        "inconsistencies": [],
        "areas_to_probe": [],
        "evidence_map": {
            "verified_claims": [],
            "missing_claims": [],
            "contradictions": []
        },
        "signal_quality": {
            "transcript_coverage": "minimal",
            "limiting_factors": ["max_retries_exceeded"]
        },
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
        "agent_2_output": degraded,
        "agent_2_status": "max_retries_exceeded",
        "agent_2_metadata": degraded_metadata,
        "timing": {"consistency_checker": total_latency},
    }


# ══════════════════════════════════════════════════════════════════════════════
# IMPLEMENTATION NOTES
# ══════════════════════════════════════════════════════════════════════════════

"""
TODO: Complete implementation after creating supporting modules:

1. Create src/llm/client.py with:
   - make_llm_client(provider, model, max_tokens)
   - call_llm(client, system_prompt, human_prompt, timeout)
   - extract_json_from_response(raw_response)

2. Create src/agents/prompts/consistency_checker.txt with:
   - System prompt from prompts.py::AGENT_ROUTING["agent_1"]["system"]
   - Human prompt template from prompts.py::AGENT_ROUTING["agent_1"]["human"]

3. Create src/agents/prompts/__init__.py with:
   - load_prompt(agent_name) function

4. Create src/models/agent_result.py with:
   - AgentState TypedDict
   - AgentStatus enum

5. Update this file to:
   - Import from src.llm.client
   - Import from src.agents.prompts
   - Import from src.models.agent_result
   - Implement full retry loop with LLM calls
   - Add normalize_agent_output() call
   - Add proper error handling

RETRY LOOP STRUCTURE (from original):
```python
for attempt in range(MAX_RETRIES + 1):
    # Format human prompt with inputs
    human_prompt = format_prompt(inputs, correction_hint)
    
    # Call LLM
    raw, inp_tok, out_tok, latency_ms = await call_llm(
        llm, system_prompt, human_prompt,
        timeout=LLM_TIMEOUT_AGENT_1
    )
    
    # Extract JSON
    parsed = extract_json_from_response(raw)
    
    # Normalize enums
    parsed, corrections = normalize_agent_output(parsed)
    
    # Validate
    passed, hint = _validate_consistency_checker_output(parsed)
    
    if passed:
        # Success - return result
        return {
            "agent_2_output": parsed,
            "agent_2_status": AgentStatus.OK,
            ...
        }
    
    # Failed validation - retry with correction hint
    correction_hint = f"\\nCORRECTION NEEDED: {hint}\\n"

# Max retries exceeded - return degraded output
return {
    "agent_2_output": degraded_output,
    "agent_2_status": AgentStatus.MAX_RETRIES_EXCEEDED,
    ...
}
```
"""
