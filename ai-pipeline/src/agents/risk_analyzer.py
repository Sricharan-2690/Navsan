"""
Agent 4: Risk Analyzer
Hybrid agent - Tier 1 (local) + LLM (Claude Haiku).

Tier 1 Responsibilities (Local, no LLM cost):
- Buzzword density detection
- Vague ownership language
- Unquantified claims
- Absolute language patterns
- Tenure risk detection

LLM Responsibilities (Claude Haiku):
- Credibility assessment
- Risk signal prioritization
- Evidence-based risk scoring
- Contextual risk analysis

Migrated from:
- Tier 1: nodes_local.py::run_risk_analyzer
- LLM: nodes_llm.py::run_agent_3
Azure mapping: Agent 3 → Agent 4
"""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any, Dict, List, Tuple

logger = logging.getLogger(__name__)

# TODO: Import from src.llm.client once created
# from src.llm.client import make_llm_client, call_llm, extract_json_from_response
# from src.agents.prompts import load_prompt
# from src.models.agent_result import AgentState, AgentStatus

# Temporary constants (will move to config)
MAX_RETRIES = 2  # Increased from 1: allows 3 total attempts (initial + 2 retries)
AGENT_MAX_TOKENS = 1500  # Increased from 600 for detailed risk descriptions
LLM_TIMEOUT = 120


# ══════════════════════════════════════════════════════════════════════════════
# TIER 1: RISK DETECTION LEXICONS
# ══════════════════════════════════════════════════════════════════════════════

# Buzzwords that signal potential overstatement when used heavily
_BUZZWORDS = {
    "synergy", "leverage", "ecosystem", "paradigm", "disruptive", "innovative",
    "cutting-edge", "state-of-the-art", "best-in-class", "world-class", "pioneering",
    "transformative", "revolutionary", "game-changing", "holistic", "robust",
    "scalable", "seamless", "frictionless", "agile", "dynamic", "proactive",
    "strategic", "visionary", "thought leader", "guru", "ninja", "rockstar",
    "wizard", "evangelist", "champion",
}

# Vague ownership language — indicates unclear personal contribution
_VAGUE_OWNERSHIP = [
    r"\bresponsible for\b",
    r"\binvolved in\b",
    r"\bhelped with\b",
    r"\bworked on\b",
    r"\bassisted with\b",
    r"\bcontributed to\b",
    r"\bpart of(?: a| the)? team\b",
    r"\bsupported\b",
    r"\bparticipated in\b",
    r"\bfamiliar with\b",
]
_VAGUE_PATTERN = re.compile("|".join(_VAGUE_OWNERSHIP), re.IGNORECASE)

# Absolute quantifier language — inflated scope without metrics
_ABSOLUTES = re.compile(
    r"\b(all|every|entire|always|never|zero|100%|single-handedly|"
    r"from scratch|end-to-end|full ownership|complete redesign)\b",
    re.IGNORECASE,
)

# Metric-free impact claims — high-impact verbs without numbers
_IMPACT_VERBS = re.compile(
    r"\b(led|drove|spearheaded|architected|built|launched|scaled|"
    r"transformed|redesigned|overhauled|revolutionized)\b",
    re.IGNORECASE,
)
_HAS_METRIC = re.compile(r"\d+[%xX]?|\d+\s*(ms|seconds?|hours?|users?|requests?|million|billion|k\b)")


# ══════════════════════════════════════════════════════════════════════════════
# TIER 1: DETECTION FUNCTIONS
# ══════════════════════════════════════════════════════════════════════════════

def _detect_buzzword_density(text: str) -> Tuple[float, List[str]]:
    """Returns (density_ratio, list_of_found_buzzwords)."""
    tokens = re.findall(r"\b\w[\w\-]*\b", text.lower())
    if not tokens:
        return 0.0, []
    found = [t for t in tokens if t in _BUZZWORDS or f"{t}" in _BUZZWORDS]
    # Also catch multi-word buzzwords
    for bw in _BUZZWORDS:
        if " " in bw and bw.lower() in text.lower():
            found.append(bw)
    found = list(set(found))
    density = len(found) / max(len(tokens), 1)
    return density, found


def _detect_vague_ownership(text: str) -> Tuple[int, List[str]]:
    """Returns (count, list_of_matching_phrases)."""
    matches = _VAGUE_PATTERN.findall(text)
    return len(matches), list(set(m.lower() for m in matches))


def _detect_unquantified_impact(text: str) -> Tuple[int, List[str]]:
    """
    Find high-impact verb claims that lack numeric evidence in the same sentence.
    Returns (count, list_of_flagged_sentences).
    """
    flagged = []
    sentences = re.split(r"[.!?\n]", text)
    for sent in sentences:
        if _IMPACT_VERBS.search(sent) and not _HAS_METRIC.search(sent):
            trimmed = sent.strip()
            if len(trimmed) > 10:
                flagged.append(trimmed[:120])
    return len(flagged), flagged


def _detect_absolute_claims(text: str) -> Tuple[int, List[str]]:
    """Returns (count, list_of_absolute_phrases)."""
    matches = _ABSOLUTES.findall(text)
    return len(matches), list(set(m.lower() for m in matches))


def _detect_tenure_risk(resume_text: str) -> Tuple[bool, str]:
    """
    Simple heuristic: count role segments with durations under 12 months.
    """
    date_pattern = re.compile(
        r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})"
        r"\s*[-–—]\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})",
        re.IGNORECASE,
    )
    month_map = {
        "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
        "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
    }
    short_stints = 0
    for m in date_pattern.finditer(resume_text):
        sm, sy, em, ey = m.group(1)[:3].lower(), int(m.group(2)), m.group(3)[:3].lower(), int(m.group(4))
        duration_months = (ey - sy) * 12 + (month_map.get(em, 6) - month_map.get(sm, 6))
        if duration_months < 12:
            short_stints += 1
    if short_stints >= 2:
        return True, f"Detected {short_stints} role(s) with duration < 12 months"
    return False, ""


# ══════════════════════════════════════════════════════════════════════════════
# TIER 1: MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_risk_tier1(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Tier 1 Risk Detection (Local, no LLM cost)
    
    Reads from state:
        - resume_text: str
        - transcript_text: str
    
    Returns:
        - risk_result: Dict with risk_score, buzzword_density, risk_signals, etc.
        - risk_analyzer_time_ms: int (execution time)
    
    Output schema:
        risk_score: float 0-1 (composite risk, higher = riskier)
        buzzword_density: float 0-1
        buzzwords_found: List[str]
        vague_phrase_count: int
        vague_phrases: List[str]
        unquantified_count: int
        unquantified_sentences: List[str]
        absolute_claim_count: int
        absolute_phrases: List[str]
        tenure_risk: bool
        tenure_evidence: str
        risk_signals: List[Dict] - Typed signals with severity + evidence
        confidence: float 0-1
    
    Migrated from: nodes_local.py::run_risk_analyzer
    """
    t0 = time.monotonic()
    logger.info("run_risk_tier1: starting")

    resume_text = state.get("resume_text", "")
    transcript_text = state.get("transcript_text", "")
    combined_text = f"{resume_text}\n\n{transcript_text}"

    # Run all detectors
    buzzword_density, buzzwords_found = _detect_buzzword_density(combined_text)
    vague_count, vague_phrases = _detect_vague_ownership(resume_text)
    unquantified_count, unquantified_sentences = _detect_unquantified_impact(resume_text)
    absolute_count, absolute_phrases = _detect_absolute_claims(combined_text)
    tenure_risk, tenure_evidence = _detect_tenure_risk(resume_text)

    # Build typed risk signals
    risk_signals: List[Dict[str, Any]] = []

    if buzzword_density > 0.03:
        risk_signals.append({
            "risk_type": "overstatement",
            "severity": "high" if buzzword_density > 0.07 else "medium",
            "description": f"High buzzword density ({buzzword_density:.2%})",
            "evidence": f"Terms found: {', '.join(buzzwords_found[:6])}",
        })

    if vague_count >= 3:
        risk_signals.append({
            "risk_type": "generalization",
            "severity": "high" if vague_count >= 6 else "medium",
            "description": f"{vague_count} vague ownership phrases detected",
            "evidence": f"Phrases: {', '.join(vague_phrases[:4])}",
        })

    if unquantified_count >= 3:
        risk_signals.append({
            "risk_type": "unverifiable_claim",
            "severity": "medium",
            "description": f"{unquantified_count} high-impact claims lack numeric evidence",
            "evidence": unquantified_sentences[0] if unquantified_sentences else "",
        })

    if absolute_count >= 2:
        risk_signals.append({
            "risk_type": "overstatement",
            "severity": "low",
            "description": f"Absolute language used {absolute_count} times",
            "evidence": f"Terms: {', '.join(absolute_phrases[:4])}",
        })

    if tenure_risk:
        risk_signals.append({
            "risk_type": "tenure_risk",
            "severity": "medium",
            "description": "Multiple short-tenure roles detected",
            "evidence": tenure_evidence,
        })

    # Composite risk score: weighted combination, capped at 1.0
    risk_score = min(1.0, (
        buzzword_density * 2.0 +           # weight: buzzwords matter most
        (vague_count / 20.0) * 0.8 +       # normalize vague phrases
        (unquantified_count / 15.0) * 0.6 +
        (absolute_count / 10.0) * 0.3 +
        (0.2 if tenure_risk else 0.0)
    ))

    # Confidence: higher when more text is available
    word_count = len(combined_text.split())
    confidence = min(1.0, word_count / 500) * 0.3 + 0.7

    elapsed_ms = max(1, int((time.monotonic() - t0) * 1000))

    result: Dict[str, Any] = {
        "risk_score": round(risk_score, 4),
        "buzzword_density": round(buzzword_density, 4),
        "buzzwords_found": buzzwords_found,
        "vague_phrase_count": vague_count,
        "vague_phrases": vague_phrases,
        "unquantified_count": unquantified_count,
        "unquantified_sentences": unquantified_sentences[:5],
        "absolute_claim_count": absolute_count,
        "absolute_phrases": absolute_phrases,
        "tenure_risk": tenure_risk,
        "tenure_evidence": tenure_evidence,
        "risk_signals": risk_signals,
        "confidence": round(confidence, 4),
    }

    logger.info(
        f"run_risk_tier1: risk_score={risk_score:.3f}, "
        f"signals={len(risk_signals)}, elapsed={elapsed_ms}ms"
    )

    return {
        "risk_result": result,
        "risk_analyzer_time_ms": elapsed_ms,
    }


# ══════════════════════════════════════════════════════════════════════════════
# LLM: VALIDATION
# ══════════════════════════════════════════════════════════════════════════════

def _validate_risk_analyzer_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """
    Structural validation for Risk Analyzer LLM output.
    Returns (passed, correction_hint).
    
    Migrated from: _validate_agent3
    """
    issues = []

    valid_types = {
        "overstatement", "skill_gap", "domain_mismatch",
        "tenure_risk", "generalization", "timeline_conflict", "unverifiable_claim",
        "sandbagging", "overreach",
    }
    for i, risk in enumerate(output.get("risks", [])):
        t = risk.get("type", "")
        if t not in valid_types:
            issues.append(f"risks[{i}].type='{t}' invalid.")
        if not risk.get("description", "").strip():
            issues.append(f"risks[{i}].description is empty.")
        impact = risk.get("impact", "")
        if impact not in ("blocking", "non_blocking"):
            issues.append(f"risks[{i}].impact='{impact}' must be 'blocking' or 'non_blocking'.")

    cred = output.get("credibility_score")
    if cred is not None and not (0.0 <= float(cred) <= 1.0):
        issues.append(f"credibility_score={cred} out of range [0,1].")

    cd = output.get("claim_density", {})
    if isinstance(cd, dict):
        if cd.get("label", "") not in ("sparse", "moderate", "dense", ""):
            issues.append(f"claim_density.label='{cd.get('label')}' must be sparse|moderate|dense.")
    elif isinstance(cd, float):
        issues.append("claim_density must be an object {label, supporting_examples}, not a float.")

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)


# ══════════════════════════════════════════════════════════════════════════════
# LLM: MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_risk_llm_analysis(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    LLM-based Risk Analysis (Claude Haiku)
    
    Reads from state:
        - preprocessed_inputs: Dict with resume, job_description, transcript, etc.
        - risk_result: Tier 1 risk detection results
    
    Returns:
        - agent_4_output: Risk analysis with risks, credibility_score, claim_density
        - agent_4_status: Status (ok/max_retries_exceeded/failed)
        - agent_4_metadata: LLM metadata
        - timing: Dict with execution time
        - errors: List of errors (if any)
    
    Output schema:
        risks: List[Dict] - Detected risks with type, description, evidence, severity, impact
        generalization_score: float - How vague/generic the claims are
        claim_density: Dict - label (sparse/moderate/dense), supporting_examples
        credibility_score: float - Overall credibility assessment
        confidence_score: float - Confidence in the analysis
        reasoning: str - Explanation
        llm_metadata: Dict - LLM call metadata
    
    Migrated from: nodes_llm.py::run_agent_3
    State key mapping: agent_3_output → agent_4_output
    """
    agent_id = "risk_analyzer_llm"
    inputs: Dict[str, Any] = state.get("preprocessed_inputs", {})
    
    # Validate inputs
    if not isinstance(inputs, dict):
        logger.error(f"{agent_id}: preprocessed_inputs is {type(inputs).__name__}, not dict")
        return {
            "agent_4_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_risk_llm_analysis",
                "error_type": "invalid_input_type",
                "message": f"preprocessed_inputs is {type(inputs).__name__}, expected dict"
            }],
        }

    if not inputs:
        logger.error(f"{agent_id}: preprocessed_inputs not in state")
        return {
            "agent_4_status": "failed",
            "errors": [{
                "agent_id": agent_id,
                "function": "run_risk_llm_analysis",
                "error_type": "missing_input",
                "message": "preprocessed_inputs not found in state"
            }],
        }

    tier1_risk = state.get("risk_result") or {}

    # Load system prompt
    from .prompts import load_prompt
    system_prompt = load_prompt("risk_analyzer")
    
    # Get LLM model from environment or use default
    from ..llm.client import get_llm_model_for_agent, call_llm_with_json_response
    model = get_llm_model_for_agent("risk_analyzer")
    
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

Tier 1 Risk Results:
- Risk Score: {tier1_risk.get("risk_score", 0.0)}
- Signals: {len(tier1_risk.get("signals", []))}
- Buzzword Density: {tier1_risk.get("buzzword_density", 0.0)}

{correction_hint}

Please analyze credibility risks and provide a detailed assessment.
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
            from ..utils.validation import normalize_risk_output, validate_risk_output
            parsed = normalize_risk_output(parsed)
            
            # Validate output
            passed, hint = validate_risk_output(parsed)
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
                    "agent_4_output": parsed,
                    "agent_4_status": "ok",
                    "agent_4_metadata": final_metadata,
                    "timing": {"risk_analyzer_llm": total_latency},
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
        "risks": [],
        "generalization_score": 0.0,
        "claim_density": {
            "label": "moderate",
            "supporting_examples": []
        },
        "credibility_score": 0.5,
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
        "agent_4_output": degraded,
        "agent_4_status": "max_retries_exceeded",
        "agent_4_metadata": degraded_metadata,
        "timing": {"risk_analyzer_llm": total_latency},
    }


# ══════════════════════════════════════════════════════════════════════════════
# COMBINED: MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_risk_analyzer(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 4: Combined Risk Analyzer (Tier 1 + LLM)
    
    This is the main entry point that orchestrates both stages:
    1. Tier 1: Local risk detection (buzzwords, vague language, etc.)
    2. LLM: Contextual risk analysis and credibility assessment (only if preprocessed_inputs available)
    
    Reads from state:
        - resume_text: str
        - transcript_text: str
        - preprocessed_inputs: Dict (optional - if not available, skips LLM analysis)
    
    Returns:
        - risk_result: Tier 1 results
        - agent_4_output: LLM results (if preprocessed_inputs available)
        - agent_4_status: Status
        - agent_4_metadata: LLM metadata (if LLM ran)
        - timing: Combined timing
        - errors: List of errors (if any)
    """
    # Run Tier 1 first
    tier1_result = await run_risk_tier1(state)
    
    # Check if preprocessed_inputs are available for LLM analysis
    preprocessed_inputs = state.get("preprocessed_inputs")
    if preprocessed_inputs and isinstance(preprocessed_inputs, dict) and preprocessed_inputs:
        # Run LLM analysis
        llm_result = await run_risk_llm_analysis(state)
        
        # Merge results
        return {
            **tier1_result,  # risk_result, risk_analyzer_time_ms
            **llm_result,    # agent_4_output, agent_4_status, agent_4_metadata, timing
        }
    else:
        # Skip LLM analysis - preprocessed_inputs not available yet
        logger.info("risk_analyzer: skipping LLM analysis - preprocessed_inputs not available")
        return tier1_result


# ══════════════════════════════════════════════════════════════════════════════
# IMPLEMENTATION NOTES
# ══════════════════════════════════════════════════════════════════════════════

"""
TODO: Complete implementation after creating supporting modules:

1. Create src/llm/client.py with LLM client functions

2. Create src/agents/prompts/risk_analyzer.txt with:
   - System prompt from prompts.py::AGENT_ROUTING["agent_3"]["system"]
   - Human prompt template from prompts.py::AGENT_ROUTING["agent_3"]["human"]

3. Update run_risk_llm_analysis() to:
   - Import from src.llm.client
   - Import from src.agents.prompts
   - Implement full retry loop with LLM calls
   - Add normalize_agent_output() call
   - Add proper error handling

RISK TYPES (valid values):
- overstatement: Inflated claims or buzzword overuse
- skill_gap: Missing required skills
- domain_mismatch: Experience doesn't match JD domain
- tenure_risk: Multiple short-tenure roles
- generalization: Vague ownership language
- timeline_conflict: Inconsistent dates or progression
- unverifiable_claim: Claims without evidence
- sandbagging: Understated abilities
- overreach: Overstated abilities

IMPACT LEVELS:
- blocking: Critical issue that should prevent hiring
- non_blocking: Concern that needs validation but not a dealbreaker

CLAIM DENSITY LABELS:
- sparse: Few specific claims, mostly generic
- moderate: Mix of specific and generic claims
- dense: Many specific, quantified claims
"""


# ══════════════════════════════════════════════════════════════════════════════
# GATE EVALUATION
# Decides whether to proceed to LLM agents or skip them
# ══════════════════════════════════════════════════════════════════════════════

# Gate thresholds
GATE_CLEAR_REJECT_THRESHOLD = 0.30  # JD match below this → reject without LLM
GATE_CLEAR_PASS_THRESHOLD = 0.85    # JD match above this AND risk low → LLM not needed for reject, but still runs for pass
GATE_HIGH_RISK_THRESHOLD = 0.55     # Risk score above this → always run LLM regardless


def evaluate_gate(state: Dict[str, Any]) -> str:
    """
    Returns one of:
        "run_llm"   → proceed to Tier 2 LLM agents
        "skip_llm"  → decisive reject, skip LLM entirely

    Gate logic is intentionally asymmetric:
        - Clear rejects (low JD match + low risk signals) → skip LLM (cost saving)
        - Passes always go through LLM (protects against false pass from weak Tier 1)
        - High risk score always triggers LLM (need narrative explanation for EU AI Act)
    """
    jd_result = state.get("jd_match_result", {})
    risk_result = state.get("risk_result", {})

    match_score = jd_result.get("match_score", 0.5)
    risk_score = risk_result.get("risk_score", 0.5)

    # Rule 1: Clear reject — JD match far too low
    if match_score < GATE_CLEAR_REJECT_THRESHOLD and risk_score < GATE_HIGH_RISK_THRESHOLD:
        logger.info(
            f"Gate: SKIP LLM — clear reject (match={match_score:.3f}, risk={risk_score:.3f})"
        )
        return "skip_llm"

    # Rule 2: High risk always needs LLM for narrative
    if risk_score >= GATE_HIGH_RISK_THRESHOLD:
        logger.info(f"Gate: RUN LLM — high risk score ({risk_score:.3f})")
        return "run_llm"

    # Rule 3: Borderline or pass → always run LLM (asymmetric protection)
    logger.info(
        f"Gate: RUN LLM — borderline or pass (match={match_score:.3f}, risk={risk_score:.3f})"
    )
    return "run_llm"
