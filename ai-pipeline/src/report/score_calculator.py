"""
Score Calculator

Calculates overall confidence scores and validates score computations.
"""
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)


def calculate_overall_score(
    core_skills: float,
    experience_relevance: float,
    domain_knowledge: float,
    communication: float,
    behavioral_fit: float,
    calibration_adjustment: float = 0.0,
    risk_penalty: float = 0.0,
    low_signal_penalty: float = 0.0
) -> float:
    """
    Calculate overall score from component scores.
    
    Formula:
        overall_score = (core_skills × 0.30 + experience_relevance × 0.25 + 
                        domain_knowledge × 0.20 + communication × 0.15 + 
                        behavioral_fit × 0.10 + calibration_adjustment)
                        - risk_penalty - low_signal_penalty
    
    Args:
        core_skills: Core skills score (0.0-1.0)
        experience_relevance: Experience relevance score (0.0-1.0)
        domain_knowledge: Domain knowledge score (0.0-1.0)
        communication: Communication score (0.0-1.0)
        behavioral_fit: Behavioral fit score (0.0-1.0)
        calibration_adjustment: Calibration adjustment (-0.10 to 0.10)
        risk_penalty: Risk penalty (0.0-0.30)
        low_signal_penalty: Low signal penalty (0.0-0.20)
        
    Returns:
        Overall score (0.0-1.0)
    """
    # Component weights (must sum to 1.0)
    weights = {
        "core_skills": 0.30,
        "experience_relevance": 0.25,
        "domain_knowledge": 0.20,
        "communication": 0.15,
        "behavioral_fit": 0.10
    }
    
    # Calculate weighted sum
    weighted_sum = (
        core_skills * weights["core_skills"] +
        experience_relevance * weights["experience_relevance"] +
        domain_knowledge * weights["domain_knowledge"] +
        communication * weights["communication"] +
        behavioral_fit * weights["behavioral_fit"]
    )
    
    # Add calibration adjustment
    weighted_sum += calibration_adjustment
    
    # Subtract penalties
    overall_score = weighted_sum - risk_penalty - low_signal_penalty
    
    # Clamp to [0.0, 1.0]
    overall_score = max(0.0, min(1.0, overall_score))
    
    logger.debug(
        f"Overall score calculated: {overall_score:.3f} "
        f"(weighted={weighted_sum:.3f}, risk_penalty={risk_penalty:.3f}, "
        f"low_signal_penalty={low_signal_penalty:.3f})"
    )
    
    return round(overall_score, 3)


def validate_score_breakdown(score_breakdown: Dict[str, Any]) -> bool:
    """
    Validate score breakdown structure and values.
    
    Args:
        score_breakdown: Score breakdown dict
        
    Returns:
        True if valid
        
    Raises:
        ValueError: If validation fails
    """
    logger.debug("Validating score breakdown")
    
    # Required components
    required_components = [
        "core_skills",
        "experience_relevance",
        "domain_knowledge",
        "communication",
        "behavioral_fit",
        "calibration_adjustment",
        "risk_penalty",
        "low_signal_penalty"
    ]
    
    # Check all components present
    for component in required_components:
        if component not in score_breakdown:
            raise ValueError(f"Missing required component: {component}")
        
        if "score" not in score_breakdown[component]:
            raise ValueError(f"Missing score for component: {component}")
    
    # Validate score ranges
    for component in ["core_skills", "experience_relevance", "domain_knowledge", 
                      "communication", "behavioral_fit"]:
        score = score_breakdown[component]["score"]
        if not (0.0 <= score <= 1.0):
            raise ValueError(f"{component} score out of range: {score}")
    
    # Validate calibration adjustment
    calibration = score_breakdown["calibration_adjustment"]["score"]
    if not (-0.10 <= calibration <= 0.10):
        raise ValueError(f"Calibration adjustment out of range: {calibration}")
    
    # Validate penalties
    risk_penalty = score_breakdown["risk_penalty"]["score"]
    if not (0.0 <= risk_penalty <= 0.30):
        raise ValueError(f"Risk penalty out of range: {risk_penalty}")
    
    low_signal_penalty = score_breakdown["low_signal_penalty"]["score"]
    if not (0.0 <= low_signal_penalty <= 0.20):
        raise ValueError(f"Low signal penalty out of range: {low_signal_penalty}")
    
    # Validate final score
    final_score = score_breakdown.get("final_score")
    if final_score is None:
        raise ValueError("Missing final_score")
    
    if not (0.0 <= final_score <= 1.0):
        raise ValueError(f"Final score out of range: {final_score}")
    
    logger.debug("Score breakdown validation passed")
    return True


def clamp_score(score: float, min_val: float = 0.0, max_val: float = 1.0) -> float:
    """
    Clamp score to specified range.
    
    Args:
        score: Score to clamp
        min_val: Minimum value
        max_val: Maximum value
        
    Returns:
        Clamped score
    """
    return max(min_val, min(max_val, score))


def safe_score(value: Any, default: float = 0.0) -> float:
    """
    Safely convert value to float score.
    
    Args:
        value: Value to convert
        default: Default if conversion fails
        
    Returns:
        Float score
    """
    try:
        return float(value)
    except (TypeError, ValueError):
        logger.warning(f"Failed to convert {value} to float, using default {default}")
        return default
