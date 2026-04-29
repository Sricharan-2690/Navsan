"""
LLM Fallback Logic

Handles fallback from primary provider (Claude) to secondary (Azure OpenAI)
when rate limits or errors occur.
"""
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

# Fallback configuration
FALLBACK_PROVIDER = "azure"
FALLBACK_MODEL = "gpt-4"


async def call_with_fallback(
    primary_provider: str,
    primary_model: str,
    system_prompt: str,
    user_prompt: str,
    fallback_provider: str = FALLBACK_PROVIDER,
    fallback_model: str = FALLBACK_MODEL,
    **kwargs
) -> Dict[str, Any]:
    """
    Call LLM with automatic fallback to secondary provider on failure.
    
    Args:
        primary_provider: Primary provider (e.g., "anthropic")
        primary_model: Primary model (e.g., "claude-sonnet-4-6")
        system_prompt: System message
        user_prompt: User message
        fallback_provider: Fallback provider (e.g., "azure")
        fallback_model: Fallback model (e.g., "gpt-4")
        **kwargs: Additional arguments for call_llm
        
    Returns:
        LLM response dict with metadata
    """
    from .client import call_llm_with_json_response
    
    try:
        # Try primary provider
        logger.info(f"Attempting primary provider: {primary_provider}/{primary_model}")
        result = await call_llm_with_json_response(
            provider=primary_provider,
            model=primary_model,
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            **kwargs
        )
        result["fallback_used"] = False
        return result
        
    except Exception as e:
        logger.warning(f"Primary provider failed: {e}. Falling back to {fallback_provider}/{fallback_model}")
        
        try:
            # Try fallback provider
            result = await call_llm_with_json_response(
                provider=fallback_provider,
                model=fallback_model,
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                **kwargs
            )
            result["fallback_used"] = True
            result["fallback_reason"] = str(e)
            return result
            
        except Exception as fallback_error:
            logger.error(f"Fallback provider also failed: {fallback_error}")
            raise Exception(f"Both primary and fallback providers failed. Primary: {e}, Fallback: {fallback_error}")


def validate_agent_output(output: Dict[str, Any], required_fields: list) -> bool:
    """
    Validate that agent output contains required fields.
    
    Args:
        output: Agent output dict
        required_fields: List of required field names
        
    Returns:
        True if valid, False otherwise
    """
    for field in required_fields:
        if field not in output:
            logger.warning(f"Missing required field: {field}")
            return False
    
    return True


def safe_score(value: Any, default: float = 0.0) -> float:
    """
    Safely convert value to float score, clamped to [0.0, 1.0].
    
    Args:
        value: Value to convert
        default: Default value if conversion fails
        
    Returns:
        Float score between 0.0 and 1.0
    """
    try:
        score = float(value)
        return max(0.0, min(1.0, score))
    except (TypeError, ValueError):
        logger.warning(f"Failed to convert {value} to float, using default {default}")
        return default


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
