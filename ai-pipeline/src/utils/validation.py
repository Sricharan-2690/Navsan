"""
Agent Output Validation and Normalization

Production-standard validation and normalization functions for all agents.
Ensures output quality, schema compliance, and enum consistency.
"""
import logging
from typing import Dict, Any, List, Tuple

logger = logging.getLogger(__name__)

# 
# ENUM NORMALIZATION
# 

# Fuzzy enum correction maps: (wrong_value -> correct_value)
# Covers the most common LLM deviations observed in practice.
_ENUM_CORRECTIONS: Dict[str, Dict[str, str]] = {
    # Recommendation / decision
    "recommendation": {
        "strong yes":       "strong_proceed",
        "strong_yes":       "strong_proceed",
        "strongly proceed": "strong_proceed",
        "yes":              "proceed",
        "maybe":            "hold",
        "borderline":       "hold",
        "no":               "decline",
        "pass":             "decline",
        "reject":           "decline",
        "strong no":        "decline",
    },
    "decision": {
        "strong yes":       "strong_proceed",
        "strong_yes":       "strong_proceed",
        "yes":              "proceed",
        "maybe":            "hold",
        "borderline":       "hold",
        "no":               "decline",
        "pass":             "decline",
        "reject":           "decline",
    },
    # Severity
    "severity": {
        "critical": "high",
        "severe":   "high",
        "minor":    "low",
        "info":     "low",
        "warning":  "medium",
        "moderate": "medium",
    },
    # Depth level
    "depth_level": {
        "surface":             "shallow",
        "basic":               "shallow",
        "surface-level":       "shallow",
        "intermediate":        "adequate",
        "moderate":            "adequate",
        "sufficient":          "adequate",
        "expert":              "deep",
        "advanced":            "deep",
        "no signal":           "insufficient_signal",
        "not mentioned":       "insufficient_signal",
        "not discussed":       "insufficient_signal",
        "n/a":                 "insufficient_signal",
    },
    "demonstrated_level": {
        "surface":             "shallow",
        "basic":               "shallow",
        "surface-level":       "shallow",
        "intermediate":        "adequate",
        "moderate":            "adequate",
        "sufficient":          "adequate",
        "expert":              "deep",
        "advanced":            "deep",
        "no signal":           "insufficient_signal",
        "not mentioned":       "insufficient_signal",
        "not discussed":       "insufficient_signal",
        "n/a":                 "insufficient_signal",
    },
    "claimed_level": {
        "novice":        "beginner",
        "basic":         "beginner",
        "entry level":   "beginner",
        "entry-level":   "beginner",
        "adequate":      "intermediate",
        "mid":           "intermediate",
        "mid-level":     "intermediate",
        "advanced":      "advanced",
        "proficient":    "advanced",
        "strong":        "advanced",
        "senior":        "expert",
        "master":        "expert",
    },
    "question_difficulty": {
        "basic":         "easy",
        "beginner":      "easy",
        "moderate":      "medium",
        "intermediate":  "medium",
        "mid":           "medium",
        "advanced":      "hard",
        "expert":        "hard",
    },
    "direction": {
        "aligned":       "accurate",
        "match":         "accurate",
        "underclaiming": "sandbagging",
        "underclaimed":  "sandbagging",
        "underselling":  "sandbagging",
        "overclaiming":  "overreach",
        "overclaimed":   "overreach",
        "inaccurate":    "overreach",
    },
    # Trajectory
    "trajectory": {
        "upward":       "linear",
        "progressive":  "linear",
        "fast":         "accelerated",
        "rapid":        "accelerated",
        "sideways":     "lateral",
        "flat":         "stagnant",
        "plateau":      "stagnant",
        "change":       "pivot",
        "career change":"pivot",
        "scattered":    "fragmented",
        "jumpy":        "fragmented",
    },
    # Inconsistency type
    "inconsistency_type": {
        "overstatement": "exaggeration",
        "inflation":     "exaggeration",
        "mismatch":      "timeline_mismatch",
        "date mismatch": "timeline_mismatch",
        "missing":       "omission",
        "avoided":       "omission",
        "conflict":      "contradiction",
        "contradicts":   "contradiction",
        "self assessment mismatch": "self_assessment_mismatch",
        "self-assessment mismatch": "self_assessment_mismatch",
        "calibration mismatch": "self_assessment_mismatch",
    },
    "risk_type": {
        "underclaiming": "sandbagging",
        "underclaimed":  "sandbagging",
        "underselling":  "sandbagging",
        "overclaiming":  "overreach",
        "overclaimed":   "overreach",
    },
    # Impact
    "impact": {
        "blocking":     "blocking",
        "blocker":      "blocking",
        "critical":     "blocking",
        "non blocking": "non_blocking",
        "non-blocking": "non_blocking",
        "minor":        "non_blocking",
        "informational":"non_blocking",
    },
    # Confidence
    "confidence": {
        "very high": "high",
        "strong":    "high",
        "weak":      "low",
        "very low":  "low",
        "moderate":  "medium",
    },
    # Domain consistency
    "level": {
        "consistent":   "coherent",
        "aligned":      "coherent",
        "mixed":        "partial",
        "inconsistent": "incoherent",
        "fragmented":   "incoherent",
    },
    # Role fit
    "role_fit": {
        "perfect fit":  "exact_fit",
        "exact":        "exact_fit",
        "close fit":    "adjacent_fit",
        "adjacent":     "adjacent_fit",
        "near fit":     "adjacent_fit",
        "stretch":      "stretch_fit",
        "gap":          "stretch_fit",
    },
}

# Which keys in agent output JSON contain enum values
_ENUM_FIELDS = set(_ENUM_CORRECTIONS.keys())


def normalize_agent_output(raw: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
    """
    Recursively walk agent JSON output and fix known enum deviations in-place.

    Returns:
        normalized_output   Dict — the corrected output
        corrections_made    List[str] — human-readable log of what was changed
    """
    corrections: List[str] = []
    result = _normalize_recursive(raw, corrections, path="")
    return result, corrections


def _normalize_recursive(obj: Any, corrections: List[str], path: str) -> Any:
    if isinstance(obj, dict):
        return {
            k: _normalize_recursive(_maybe_fix_enum(k, v, corrections, f"{path}.{k}"), corrections, f"{path}.{k}")
            for k, v in obj.items()
        }
    elif isinstance(obj, list):
        return [_normalize_recursive(item, corrections, f"{path}[{i}]") for i, item in enumerate(obj)]
    return obj


def _maybe_fix_enum(key: str, value: Any, corrections: List[str], path: str) -> Any:
    """If key is a known enum field and value is a known wrong form, fix it."""
    if not isinstance(value, str):
        return value

    correction_map = None
    if key == "type":
        if ".inconsistencies[" in path:
            correction_map = _ENUM_CORRECTIONS.get("inconsistency_type")
        elif ".risks[" in path:
            correction_map = _ENUM_CORRECTIONS.get("risk_type")
    elif key in _ENUM_FIELDS:
        correction_map = _ENUM_CORRECTIONS[key]

    if not correction_map:
        return value
    lower = value.lower().strip()
    if lower in correction_map:
        correct = correction_map[lower]
        corrections.append(f"{path}: '{value}' → '{correct}'")
        return correct
    return value


# 
# AGENT-SPECIFIC NORMALIZATION FUNCTIONS
# 

def normalize_consistency_output(output: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize consistency checker output."""
    normalized, corrections = normalize_agent_output(output)
    if corrections:
        logger.info(f"Consistency checker: normalized {len(corrections)} enum(s)")
    return normalized


def normalize_skills_output(output: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize skills assessor output."""
    normalized, corrections = normalize_agent_output(output)
    if corrections:
        logger.info(f"Skills assessor: normalized {len(corrections)} enum(s)")
    return normalized


def normalize_career_output(output: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize career progression output."""
    normalized, corrections = normalize_agent_output(output)
    if corrections:
        logger.info(f"Career progression: normalized {len(corrections)} enum(s)")
    return normalized


def normalize_depth_output(output: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize depth analyzer output."""
    normalized, corrections = normalize_agent_output(output)
    if corrections:
        logger.info(f"Depth analyzer: normalized {len(corrections)} enum(s)")
    return normalized


def normalize_risk_output(output: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize risk analyzer output."""
    normalized, corrections = normalize_agent_output(output)
    if corrections:
        logger.info(f"Risk analyzer: normalized {len(corrections)} enum(s)")
    return normalized


# 
# VALIDATION FUNCTIONS
# 

def validate_consistency_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """
    Structural validation for Consistency Checker output.
    Returns (passed, correction_hint).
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
        # For omission, check it has the "question → response" separator (more flexible)
        if t == "omission" and tq and "→" not in tq and "->" not in tq and ":" not in tq:
            issues.append(
                f"inconsistencies[{i}].transcript_quote for omission should contain "
                f"'[interviewer question] → [evasive response]' format or similar separator."
            )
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


def validate_depth_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """Structural + coverage validation for Depth Analyzer."""
    issues = []

    topics = output.get("topics", [])
    if not topics:
        issues.append(
            "topics array is empty — CRITICAL ERROR. "
            "You MUST return at least one topic. "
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
        if not calibration:
            issues.append(f"topics[{i}].calibration_assessment is missing.")
        else:
            claimed = calibration.get("claimed_level")
            # Handle JSON null as None
            if claimed == "null" or claimed is None:
                claimed = None
            if claimed not in valid_claimed:
                issues.append(f"topics[{i}].calibration_assessment.claimed_level='{claimed}' invalid.")
            demonstrated = calibration.get("demonstrated_level")
            if demonstrated not in valid_levels:
                issues.append(f"topics[{i}].calibration_assessment.demonstrated_level='{demonstrated}' invalid.")
            difficulty = calibration.get("question_difficulty")
            # Handle JSON null as None
            if difficulty == "null" or difficulty is None:
                difficulty = None
            if difficulty not in valid_difficulty:
                issues.append(f"topics[{i}].calibration_assessment.question_difficulty='{difficulty}' invalid.")
            direction = calibration.get("direction")
            if direction not in valid_direction:
                issues.append(f"topics[{i}].calibration_assessment.direction='{direction}' invalid.")
            sev = calibration.get("severity")
            if sev not in ("low", "medium", "high"):
                issues.append(f"topics[{i}].calibration_assessment.severity='{sev}' invalid.")

    overall = output.get("overall_depth")
    if overall is not None and not (0.0 <= float(overall) <= 1.0):
        issues.append(f"overall_depth={overall} out of range.")
    calibrated_overall = output.get("calibrated_overall_depth", overall)
    if calibrated_overall is not None and not (0.0 <= float(calibrated_overall) <= 1.0):
        issues.append(f"calibrated_overall_depth={calibrated_overall} out of range.")

    beh = output.get("behavioral_assessment", {})
    if not beh:
        issues.append("behavioral_assessment is missing entirely.")

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)


def validate_risk_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """Structural validation for Risk Analyzer."""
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


def validate_career_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """Structural validation for Career Progression."""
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


def validate_skills_output(output: Dict[str, Any]) -> Tuple[bool, str]:
    """Structural + arithmetic validation for Skills Assessor."""
    issues = []

    # Evaluation summary
    es = output.get("evaluation_summary", {})
    valid_recs = {"strong_proceed", "proceed", "hold", "decline"}
    if es.get("recommendation", "") not in valid_recs:
        issues.append(f"evaluation_summary.recommendation='{es.get('recommendation')}' invalid.")
    overall = es.get("overall_score")
    if overall is not None and not (0.0 <= float(overall) <= 1.0):
        issues.append(f"evaluation_summary.overall_score={overall} out of range.")
    if es.get("role_fit", "") not in ("exact_fit", "adjacent_fit", "stretch_fit", ""):
        issues.append(f"evaluation_summary.role_fit='{es.get('role_fit')}' invalid.")

    # Score breakdown arithmetic check
    sb = output.get("score_breakdown", {})
    components = ["core_skills", "experience_relevance", "domain_knowledge", "communication", "behavioral_fit"]
    expected_weights = {"core_skills": 0.30, "experience_relevance": 0.25,
                        "domain_knowledge": 0.20, "communication": 0.15, "behavioral_fit": 0.10}
    weighted_sum = 0.0
    for comp in components:
        c = sb.get(comp, {})
        score = c.get("score")
        weight = c.get("weight")
        if score is None:
            issues.append(f"score_breakdown.{comp}.score is missing.")
            continue
        if not (0.0 <= float(score) <= 1.0):
            issues.append(f"score_breakdown.{comp}.score={score} out of range.")
        # Verify weight matches expected
        if weight is not None and abs(float(weight) - expected_weights[comp]) > 0.01:
            issues.append(
                f"score_breakdown.{comp}.weight={weight} doesn't match expected {expected_weights[comp]}."
            )
        weighted_sum += float(score) * expected_weights[comp]

    calibration_adj = sb.get("calibration_adjustment", {}).get("score")
    if calibration_adj is None:
        issues.append("score_breakdown.calibration_adjustment.score is missing.")
        calibration_adj = 0.0
    elif not (-0.10 <= float(calibration_adj) <= 0.10):
        issues.append(f"score_breakdown.calibration_adjustment.score={calibration_adj} out of range [-0.10, 0.10].")

    risk_pen   = float(sb.get("risk_penalty",    {}).get("score", 0) or 0)
    signal_pen = float(sb.get("low_signal_penalty", {}).get("score", 0) or 0)
    final_declared = float(sb.get("final_score", -1) or -1)
    if final_declared >= 0:
        computed = max(0.0, min(1.0, weighted_sum + float(calibration_adj) - risk_pen - signal_pen))
        if abs(computed - final_declared) > 0.15:
            issues.append(
                f"score_breakdown.final_score={final_declared:.3f} deviates from "
                f"computed={computed:.3f} (weighted_sum={weighted_sum:.3f}, "
                f"calibration_adj={float(calibration_adj):.3f}, risk_pen={risk_pen:.3f}, "
                f"signal_pen={signal_pen:.3f}). "
                f"Show the arithmetic in derivation_note."
            )

    # Final decision enum alignment
    fd = output.get("final_decision", {})
    valid_decisions = {"strong_proceed", "proceed", "hold", "decline"}
    if fd.get("decision", "") not in valid_decisions:
        issues.append(f"final_decision.decision='{fd.get('decision')}' must be one of: {valid_decisions}")

    # Recommendation ↔ decision consistency (allow compatible values)
    rec = es.get("recommendation", "")
    dec = fd.get("decision", "")
    
    # Define compatible recommendation/decision pairs
    # strong_proceed is compatible with proceed (stronger version)
    # proceed is compatible with strong_proceed (weaker version)
    compatible_pairs = {
        ("strong_proceed", "strong_proceed"),
        ("strong_proceed", "proceed"),  # Allow stronger final decision
        ("proceed", "proceed"),
        ("proceed", "strong_proceed"),  # Allow weaker recommendation with stronger decision
        ("hold", "hold"),
        ("decline", "decline"),
    }
    
    if rec and dec and (rec, dec) not in compatible_pairs:
        issues.append(
            f"evaluation_summary.recommendation='{rec}' and final_decision.decision='{dec}' conflict. "
            f"Compatible pairs: strong_proceed↔proceed, hold↔hold, decline↔decline."
        )

    if not issues:
        return True, ""
    return False, "Fix these issues:\n" + "\n".join(f"- {i}" for i in issues)