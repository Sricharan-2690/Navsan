"""
Agent 6: Depth Analyzer
LLM agent (Claude Haiku) - analyzes technical depth per topic.

Responsibilities:
- Topic-by-topic depth assessment
- Calibration analysis (claimed vs demonstrated skill level)
- Confidence scoring per topic
- Overall depth calculation (CRITICAL: excludes insufficient_signal topics)

Migrated from: nodes_llm.py::run_agent_2
Azure mapping: Agent 2 → Agent 6

CRITICAL FIX INCLUDED: overall_depth calculation excludes insufficient_signal topics
This prevents penalizing candidates for topics not discussed in the interview.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Dict, List, Tuple

logger = logging.getLogger(__name__)

# TODO: Import from src.llm.client once created
# from src.llm.client import make_llm_client, call_llm, extract_json_from_response
# from src.llm.fallback import validate_depth_analyzer_output
# from src.agents.prompts import load_prompt
# from src.models.agent_result import AgentState, AgentStatus

# Temporary constants (will move to config)
MAX_RETRIES = 2  # Increased from 1: allows 3 total attempts (initial + 2 retries)
AGENT_MAX_TOKENS = 4000  # Increased from 1800 - Haiku is verbose with calibration analysis
LLM_TIMEOUT = 120


# 
# VALIDATION
# 

def _validate_depth_analyzer_output(output: Dict[str, Any], expected_topics: List[str]) -> Tuple[bool, str]:
    """
    Structural + coverage validation for Depth Analyzer output.
    Returns (passed, correction_hint).
    
    Migrated from: _validate_agent2
    """
    issues = []

    topics = output.get("topics", [])
    if not topics:
        issues.append(
            "topics array is empty — CRITICAL ERROR. "
            "You MUST return at least one topic. "
            f"Expected topics to analyze: {expected_topics}. "
            "If none were discussed, create one topic called 'General Discussion' "
            "with depth_level='insufficient_signal' and raw_depth_score=0.0"
        )

    valid_levels = {"shallow", "adequate", "deep", "insufficient_signal"}
    valid_claimed = {"beginner", "intermediate", "advanced", "expert", None}
    valid_difficulty = {"easy", "medium", "hard", None}
    valid_direction = {"sandbagging", "accurate", "overreach"}
    
    for i, t in enumerate(topics):
        level = t.get("depth_level", "")
        if level not in valid_levels:
            issues.append(f"topics[{i}].depth_level='{level}' invalid. Must be one of: {valid_levels}")
        
        raw_score = t.get("raw_depth_score", t.get("depth_score"))
        calibrated_score = t.get("calibrated_depth_score", raw_score)
        
        if raw_score is None:
            issues.append(f"topics[{i}].raw_depth_score is missing.")
        elif not (0.0 <= float(raw_score) <= 1.0):
            issues.append(f"topics[{i}].raw_depth_score={raw_score} out of range [0, 1].")
        
        if calibrated_score is None:
            issues.append(f"topics[{i}].calibrated_depth_score is missing.")
        elif not (0.0 <= float(calibrated_score) <= 1.0):
            issues.append(f"topics[{i}].calibrated_depth_score={calibrated_score} out of range [0, 1].")
        
        # RELAXED: Evidence quote optional if depth_reasoning provided
        if level not in ("insufficient_signal", ""):
            evidence = t.get("evidence", {})
            has_quote = evidence.get("transcript_quote") not in [None, "", "null", "None"]
            has_reasoning = evidence.get("depth_reasoning") not in [None, "", "null", "None"]
            
            if not has_quote and not has_reasoning:
                issues.append(
                    f"topics[{i}] ('{t.get('name','')}') must have EITHER "
                    f"transcript_quote OR depth_reasoning in evidence."
                )

        calibration = t.get("calibration_assessment", {})
        if not isinstance(calibration, dict):
            issues.append(f"topics[{i}].calibration_assessment must be a dict.")
            continue
        
        # RELAXED: Only validate non-null optional fields
        claimed = calibration.get("claimed_level")
        if claimed is not None and claimed not in valid_claimed:
            issues.append(f"topics[{i}].calibration_assessment.claimed_level='{claimed}' invalid.")
        
        demonstrated = calibration.get("demonstrated_level")
        if demonstrated is not None and demonstrated not in valid_levels:
            issues.append(f"topics[{i}].calibration_assessment.demonstrated_level='{demonstrated}' invalid.")
        
        difficulty = calibration.get("question_difficulty")
        if difficulty is not None and difficulty not in valid_difficulty:
            issues.append(f"topics[{i}].calibration_assessment.question_difficulty='{difficulty}' invalid.")
        
        direction = calibration.get("direction")
        if direction is not None and direction not in valid_direction:
            issues.append(f"topics[{i}].calibration_assessment.direction='{direction}' invalid.")
        
        sev = calibration.get("severity")
        if sev is not None and sev not in ("low", "medium", "high"):
            issues.append(f"topics[{i}].calibration_assessment.severity='{sev}' invalid.")

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)


# 
# REPAIR LOGIC (CRITICAL: Contains overall_depth fix)
# 

def _safe_score(value: Any, default: float = 0.0) -> float:
    """Safely convert value to float, return default if invalid."""
    try:
        return float(value) if value is not None else default
    except (ValueError, TypeError):
        return default


def _safe_enum(value: Any, default: str = None) -> str:
    """Safely convert value to string, return default if None/null."""
    if value in [None, "null", "None", ""]:
        return default
    return str(value)


def _make_fallback_topic(name: str) -> Dict[str, Any]:
    """Create a fallback topic for missing expected topics."""
    return {
        "name": name,
        "depth_level": "insufficient_signal",
        "raw_depth_score": 0.0,
        "calibrated_depth_score": 0.0,
        "confidence_score": 0.1,
        "evidence": {
            "transcript_quote": None,
            "depth_reasoning": f"Topic '{name}' was not discussed in the interview"
        },
        "signals": {
            "technical_specificity": "unknown",
            "clarity": "unknown"
        },
        "calibration_assessment": {
            "claimed_level": None,
            "demonstrated_level": "insufficient_signal",
            "question_difficulty": None,
            "direction": "accurate",
            "severity": "low",
            "reasoning": f"No calibration judgment available for '{name}' - not discussed"
        }
    }


def _repair_depth_analyzer_output(
    output: Dict[str, Any], 
    expected_topics: List[str], 
    minor_repairs_only: bool = False,
    candidate_self_assessment: Optional[Dict[str, str]] = None
) -> Dict[str, Any]:
    """
    Repair Depth Analyzer output by backfilling missing topics and normalizing values.
    
    CRITICAL: Contains the overall_depth fix that excludes insufficient_signal topics.
    Also populates claimed_level from candidate_self_assessment data.
    
    Args:
        output: Raw agent output
        expected_topics: List of topics that should be analyzed
        minor_repairs_only: If True, only fix null values. If False, backfill missing topics.
        candidate_self_assessment: Dict mapping topics to claimed skill levels
    
    Returns:
        Repaired output with correct overall_depth calculation and calibration data
    
    Migrated from: nodes_llm.py::_repair_agent2_output
    """
    repaired = dict(output or {})
    repairs_made = []
    
    # Ensure topics is a list
    topics = repaired.get("topics")
    if not isinstance(topics, list):
        if minor_repairs_only:
            raise ValueError("topics is not a list - structural failure, should retry")
        topics = []
        repairs_made.append("topics was not a list, reset to empty array")
    
    # Get existing topic names (lowercase for matching)
    existing_names = [t.get("name", "").lower() for t in topics if isinstance(t, dict)]
    
    # Backfill missing expected topics (only in full repair mode)
    if not minor_repairs_only:
        for expected in expected_topics:
            if expected.lower() not in existing_names:
                topics.append(_make_fallback_topic(expected))
                repairs_made.append(f"backfilled missing topic '{expected}'")
        
        # Ensure at least one topic exists
        if not topics:
            topics.append(_make_fallback_topic("General Discussion"))
            repairs_made.append("no topics found, added fallback 'General Discussion'")
    
    # Populate claimed_level from candidate_self_assessment
    if candidate_self_assessment:
        for topic in topics:
            topic_name = topic.get("name", "")
            cal = topic.get("calibration_assessment", {})
            
            # Try exact match first, then case-insensitive
            claimed_level = candidate_self_assessment.get(topic_name)
            if not claimed_level:
                # Try case-insensitive match
                for key, value in candidate_self_assessment.items():
                    if key.lower() == topic_name.lower():
                        claimed_level = value
                        break
            
            # Set claimed_level if found
            if claimed_level and cal.get("claimed_level") is None:
                cal["claimed_level"] = claimed_level
                repairs_made.append(f"populated claimed_level='{claimed_level}' for topic '{topic_name}'")
    
    # Normalize null values and invalid enum values
    # Track separately: critical fixes (required fields) vs acceptable nulls (optional fields)
    critical_null_fixes = 0  # Required fields that were null
    optional_null_count = 0  # Optional fields that are null (acceptable)
    coercion_count = 0
    
    # Coercion maps for common invalid enum values
    demonstrated_level_map = {
        "moderate": "adequate",
        "medium": "adequate", 
        "intermediate": "adequate",
        "partial": "shallow",
        "basic": "shallow",
        "advanced": "deep",
        "expert": "deep"
    }
    
    direction_map = {
        "inaccurate": "overreach",
        "misaligned": "overreach",
        "aligned": "accurate",
        "match": "accurate"
    }
    
    for topic in topics:
        # Normalize calibration_assessment null values
        cal = topic.get("calibration_assessment", {})
        
        # claimed_level: OPTIONAL - null is valid (no self-assessment available)
        if cal.get("claimed_level") in [None, "null", "None", ""]:
            cal["claimed_level"] = _safe_enum(cal.get("claimed_level"))
            optional_null_count += 1
        
        # question_difficulty: OPTIONAL - null is valid (difficulty not provided)
        if cal.get("question_difficulty") in [None, "null", "None", ""]:
            cal["question_difficulty"] = _safe_enum(cal.get("question_difficulty"))
            optional_null_count += 1
        
        # demonstrated_level: REQUIRED - null is invalid, must be a valid enum
        demo_level = cal.get("demonstrated_level")
        if demo_level in [None, "null", "None", ""]:
            cal["demonstrated_level"] = _safe_enum(demo_level, "insufficient_signal")
            critical_null_fixes += 1
        elif demo_level in demonstrated_level_map:
            cal["demonstrated_level"] = demonstrated_level_map[demo_level]
            coercion_count += 1
            logger.debug(f"depth_analyzer repair: coerced demonstrated_level '{demo_level}' → '{cal['demonstrated_level']}'")
        
        # direction: REQUIRED - null is invalid, must be a valid enum
        direction = cal.get("direction")
        if direction in [None, "null", "None", ""]:
            cal["direction"] = _safe_enum(direction, "accurate")
            critical_null_fixes += 1
        elif direction in direction_map:
            cal["direction"] = direction_map[direction]
            coercion_count += 1
            logger.debug(f"depth_analyzer repair: coerced direction '{direction}' → '{cal['direction']}'")
        
        # severity: REQUIRED - null is invalid, must be a valid enum
        if cal.get("severity") in [None, "null", "None", ""]:
            cal["severity"] = _safe_enum(cal.get("severity"), "low")
            critical_null_fixes += 1
        
        topic["calibration_assessment"] = cal
        
        # depth_level: REQUIRED - null is invalid, must be a valid enum
        if topic.get("depth_level") in [None, "null", "None", ""]:
            topic["depth_level"] = _safe_enum(topic.get("depth_level"), "insufficient_signal")
            critical_null_fixes += 1
        
        # Scores: REQUIRED - null is invalid, must be numeric
        if topic.get("raw_depth_score") is None:
            topic["raw_depth_score"] = 0.0
            critical_null_fixes += 1
        if topic.get("calibrated_depth_score") is None:
            topic["calibrated_depth_score"] = 0.0
            critical_null_fixes += 1
        if topic.get("confidence_score") is None:
            topic["confidence_score"] = 0.2
            critical_null_fixes += 1
    
    # Log repairs
    if critical_null_fixes > 0:
        repairs_made.append(f"fixed {critical_null_fixes} null required fields")
    
    if optional_null_count > 0:
        repairs_made.append(f"normalized {optional_null_count} optional null fields")
    
    if coercion_count > 0:
        repairs_made.append(f"coerced {coercion_count} enum values")
    
    # Deduplicate topics by name
    original_count = len(topics)
    topics_dict = {}
    for topic in topics:
        name = topic.get("name", "")
        if name and name not in topics_dict:
            topics_dict[name] = topic
        elif name in topics_dict:
            logger.warning(f"depth_analyzer: duplicate topic '{name}' detected, keeping first occurrence")
    
    topics = list(topics_dict.values())
    if len(topics) < original_count:
        repairs_made.append(f"deduplicated topics: {original_count} → {len(topics)}")
    
    repaired["topics"] = topics
    
    #  CRITICAL FIX: Compute overall_depth excluding insufficient_signal topics
    # This prevents penalizing candidates for topics not discussed in the interview
    if topics:
        CONFIDENCE_THRESHOLD = 0.4
        
        # Filter topics by confidence threshold AND exclude insufficient_signal
        high_conf_topics = [
            t for t in topics 
            if _safe_score(t.get("confidence_score"), 0.0) >= CONFIDENCE_THRESHOLD
            and t.get("depth_level") != "insufficient_signal"  #  CRITICAL: Exclude undiscussed topics
        ]
        
        if high_conf_topics:
            # Weighted mean: depth * confidence
            weighted_sum = sum(
                _safe_score(t.get("calibrated_depth_score"), 0.5) * _safe_score(t.get("confidence_score"), 0.5)
                for t in high_conf_topics
            )
            weight_sum = sum(_safe_score(t.get("confidence_score"), 0.5) for t in high_conf_topics)
            repaired["overall_depth"] = round(weighted_sum / weight_sum, 2) if weight_sum > 0 else 0.5
            
            if minor_repairs_only:
                # Model succeeded, high confidence
                insufficient_signal_count = len([t for t in topics if t.get("depth_level") == "insufficient_signal"])
                logger.info(
                    f"depth_analyzer: computed weighted overall_depth={repaired['overall_depth']} "
                    f"from {len(high_conf_topics)}/{len(topics)} high-confidence topics "
                    f"({insufficient_signal_count} insufficient_signal topics excluded)"
                )
            else:
                # Model failed validation, degraded output
                # Only mark as degraded if significant CRITICAL null fixes (>3 per topic on average)
                # Optional nulls (claimed_level, question_difficulty) are acceptable
                critical_threshold = len(topics) * 3  # Allow ~3 critical nulls per topic
                if critical_null_fixes > critical_threshold:
                    logger.warning(
                        f"depth_analyzer: DEGRADED OUTPUT - computed overall_depth={repaired['overall_depth']} "
                        f"from {len(high_conf_topics)}/{len(topics)} topics "
                        f"(validation failed, {critical_null_fixes} critical null fixes, {optional_null_count} optional nulls)"
                    )
                    repaired["confidence_score"] = 0.4
                    repairs_made.append("marked as degraded output with confidence_score=0.4")
                else:
                    logger.info(
                        f"depth_analyzer: computed overall_depth={repaired['overall_depth']} "
                        f"from {len(high_conf_topics)}/{len(topics)} topics "
                        f"(minor repairs: {critical_null_fixes} critical fixes, {optional_null_count} optional nulls, {coercion_count} coercions)"
                    )
        else:
            # Fallback: use only topics that were actually discussed
            discussed_topics = [t for t in topics if t.get("depth_level") != "insufficient_signal"]
            if discussed_topics:
                depths = [_safe_score(t.get("calibrated_depth_score"), 0.5) for t in discussed_topics]
                repaired["overall_depth"] = round(sum(depths) / len(depths), 2)
                repaired["confidence_score"] = 0.3
                repairs_made.append(
                    f"all discussed topics below confidence threshold, using simple mean overall_depth={repaired['overall_depth']}, confidence=0.3"
                )
            else:
                # No topics were discussed - neutral score
                repaired["overall_depth"] = 0.5
                repaired["confidence_score"] = 0.2
                repairs_made.append("no topics discussed, using neutral overall_depth=0.5, confidence=0.2")
    else:
        # No topics at all
        repaired["overall_depth"] = 0.5
        repaired["confidence_score"] = 0.1
        repairs_made.append("no topics found, using neutral overall_depth=0.5, confidence=0.1")
    
    # Set calibrated_overall_depth (same as overall_depth for now)
    repaired["calibrated_overall_depth"] = repaired["overall_depth"]
    
    if repairs_made:
        logger.info(f"depth_analyzer repair: {'; '.join(repairs_made)}")
    
    return repaired


# 
# MAIN ENTRY POINT
# 

async def run_depth_analyzer(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 6: Depth & Topic Confidence Analyzer
    
    Reads from state:
        - preprocessed_inputs: Dict with resume, job_description, candidate_turns, etc.
        - extracted_topics: List of topics to analyze
    
    Returns:
        - agent_6_output: Depth analysis with topics, overall_depth, calibration
        - agent_6_status: Status (ok/max_retries_exceeded/failed)
        - agent_6_metadata: LLM metadata
        - timing: Dict with execution time
        - errors: List of errors (if any)
    
    Output schema:
        topics: List[Dict] - Per-topic analysis
            - name: str - Topic name
            - depth_level: str (shallow/adequate/deep/insufficient_signal)
            - raw_depth_score: float 0-1
            - calibrated_depth_score: float 0-1
            - confidence_score: float 0-1
            - evidence: Dict - transcript_quote, depth_reasoning
            - signals: Dict - technical_specificity, clarity
            - calibration_assessment: Dict - claimed vs demonstrated analysis
        behavioral_assessment: Dict - Behavioral observations
        overall_depth: float 0-1 - CRITICAL: Excludes insufficient_signal topics
        calibrated_overall_depth: float 0-1
        confidence_score: float 0-1
        reasoning: str - Overall reasoning
        llm_metadata: Dict - LLM call metadata
    
    Migrated from: nodes_llm.py::run_agent_2
    State key mapping: agent_2_output → agent_6_output
    
    CRITICAL FIX: overall_depth calculation excludes insufficient_signal topics
    """
    agent_id = "depth_analyzer"
    inputs: Dict[str, Any] = state.get("preprocessed_inputs", {})
    
    # Validate inputs
    if not isinstance(inputs, dict):
        logger.error(f"{agent_id}: preprocessed_inputs is {type(inputs).__name__}, not dict. Value: {str(inputs)[:200]}")
        return {
            "agent_6_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_depth_analyzer",
                "error_type": "invalid_input_type",
                "message": f"preprocessed_inputs is {type(inputs).__name__}, expected dict"
            }],
        }
    
    expected_topics: List[str] = state.get("extracted_topics") or inputs.get("_topics_list", [])

    if not inputs:
        logger.error(f"{agent_id}: preprocessed_inputs not in state")
        return {
            "agent_6_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_depth_analyzer",
                "error_type": "missing_input",
                "message": "preprocessed_inputs not found in state"
            }],
        }

    # Load system prompt
    from .prompts import load_prompt
    system_prompt = load_prompt("depth_analyzer")
    
    # Get LLM model from environment or use default
    from ..llm.client import get_llm_model_for_agent, call_llm_with_json_response
    model = get_llm_model_for_agent("depth_analyzer")
    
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

Transcript Summary:
{inputs.get("transcript_summary", inputs["transcript_text"])}

Candidate Turns:
{inputs.get("candidate_turns", "Not available")}

Calibration Context:
{inputs.get("calibration_context", "Not available")}

Expected Topics:
{", ".join(expected_topics) if expected_topics else "Not specified"}

{correction_hint}

Please analyze the depth of knowledge demonstrated for each topic.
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
            
            # Repair and normalize output (includes overall_depth fix)
            from ..utils.validation import validate_depth_output
            candidate_self_assessment = inputs.get("candidate_self_assessment", {})
            parsed = _repair_depth_analyzer_output(
                parsed, 
                expected_topics, 
                minor_repairs_only=False,
                candidate_self_assessment=candidate_self_assessment
            )
            
            # Validate output
            passed, hint = validate_depth_output(parsed)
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
                    "agent_6_output": parsed,
                    "agent_6_status": "ok",
                    "agent_6_metadata": final_metadata,
                    "timing": {"depth_analyzer": total_latency},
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
    
    # Create minimal degraded output
    degraded_topics = []
    for topic_name in expected_topics[:3] if expected_topics else ["General Discussion"]:
        degraded_topics.append({
            "name": topic_name,
            "depth_level": "insufficient_signal",
            "raw_depth_score": 0.0,
            "calibrated_depth_score": 0.0,
            "confidence_score": 0.1,
            "evidence": {
                "transcript_quote": None,
                "depth_reasoning": "Max retries exceeded"
            },
            "signals": {
                "technical_specificity": "unknown",
                "clarity": "unknown"
            },
            "calibration_assessment": {
                "claimed_level": None,
                "demonstrated_level": "insufficient_signal",
                "question_difficulty": None,
                "direction": "accurate",
                "severity": "low",
                "reasoning": "Max retries exceeded"
            }
        })
    
    degraded = parsed if parsed is not None else {
        "topics": degraded_topics,
        "behavioral_assessment": {},
        "overall_depth": 0.0,
        "calibrated_overall_depth": 0.0,
        "confidence_score": 0.1,
        "reasoning": "Max retries exceeded — output degraded."
    }
    
    # Apply repair logic to ensure overall_depth is calculated correctly
    candidate_self_assessment = inputs.get("candidate_self_assessment", {})
    degraded = _repair_depth_analyzer_output(
        degraded, 
        expected_topics, 
        minor_repairs_only=True,
        candidate_self_assessment=candidate_self_assessment
    )
    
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
        "agent_6_output": degraded,
        "agent_6_status": "max_retries_exceeded",
        "agent_6_metadata": degraded_metadata,
        "timing": {"depth_analyzer": total_latency},
    }


# 
# IMPLEMENTATION NOTES
# 

"""
TODO: Complete implementation after creating supporting modules:

1. Create src/llm/client.py with LLM client functions

2. Create src/agents/prompts/depth_analyzer.txt with:
   - System prompt from prompts.py::AGENT_ROUTING["agent_2"]["system"]
   - Human prompt template from prompts.py::AGENT_ROUTING["agent_2"]["human"]

3. Update this file to:
   - Import from src.llm.client
   - Import from src.agents.prompts
   - Import from src.models.agent_result
   - Implement full retry loop with LLM calls
   - Add normalize_agent_output() call
   - Add proper error handling

DEPTH LEVELS (valid values):
- shallow: Basic understanding, surface-level discussion
- adequate: Good understanding with some depth
- deep: Strong technical depth with specifics
- insufficient_signal: Topic not discussed in interview

CLAIMED LEVELS (self-assessment):
- beginner: 0-1 years experience
- intermediate: 2-4 years experience  
- advanced: 5-8 years experience
- expert: 8+ years experience

CALIBRATION DIRECTIONS:
- sandbagging: Understated abilities (claimed < demonstrated)
- accurate: Claimed level matches demonstrated level
- overreach: Overstated abilities (claimed > demonstrated)

QUESTION DIFFICULTY:
- easy: Basic questions
- medium: Moderate complexity
- hard: Advanced/complex questions

CRITICAL FIX EXPLANATION:
The overall_depth calculation now excludes topics with depth_level="insufficient_signal".
This prevents penalizing candidates for topics that weren't discussed in the interview.

Before fix: overall_depth included all topics, so undiscussed topics (score 0.0) lowered the average
After fix: overall_depth only includes discussed topics, giving a fair assessment

Example:
- 8 topics total
- 3 discussed (scores: 0.8, 0.7, 0.6) 
- 5 not discussed (insufficient_signal)

Before: overall_depth = (0.8 + 0.7 + 0.6 + 0 + 0 + 0 + 0 + 0) / 8 = 0.26
After: overall_depth = (0.8 + 0.7 + 0.6) / 3 = 0.70

This fix was critical for test9 where overall_depth improved from 0.37 → 0.68.
"""