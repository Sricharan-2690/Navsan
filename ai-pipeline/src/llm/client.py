"""
LLM Client Wrapper

Provides a unified interface for calling LLM providers (Anthropic Claude)
with retry logic, error handling, and response parsing.
"""
import os
import time
import json
import logging
from typing import Dict, Any, Optional, List, Tuple
import asyncio

logger = logging.getLogger(__name__)

# LLM Configuration Constants
AGENT_MAX_TOKENS = 4096
MAX_RETRIES = 3
LLM_TIMEOUT_SECONDS = 120
RETRY_DELAY_SECONDS = 2

# Lazy-loaded Anthropic client
_anthropic_client = None


def _get_anthropic_client():
    """
    Lazy load Anthropic client.
    
    Returns:
        Anthropic client instance
    """
    global _anthropic_client
    
    if _anthropic_client is None:
        try:
            from anthropic import AsyncAnthropic
            
            # Try to get API key from settings first, then fallback to environment
            api_key = None
            try:
                from ..config.settings import settings
                api_key = settings.anthropic_api_key
            except ImportError:
                pass
            
            # Fallback to direct environment access
            if not api_key:
                api_key = os.getenv("ANTHROPIC_API_KEY")
            
            if not api_key:
                raise ValueError("ANTHROPIC_API_KEY environment variable not set")
                
            _anthropic_client = AsyncAnthropic(api_key=api_key)
            logger.info("Anthropic client initialized")
        except ImportError:
            logger.error("Anthropic SDK not installed. Install with: pip install anthropic")
            raise
    
    return _anthropic_client


async def call_llm(
    system_prompt: str,
    user_prompt: str,
    model: str = "claude-sonnet-4-20250514",
    max_tokens: int = AGENT_MAX_TOKENS,
    temperature: float = 0.0,
    timeout: int = LLM_TIMEOUT_SECONDS,
    max_retries: int = MAX_RETRIES
) -> Tuple[str, int, int, int]:
    """
    Call Anthropic Claude with retry logic and error handling.
    
    Args:
        system_prompt: System message/instructions
        user_prompt: User message/query
        model: Model identifier (default: claude-sonnet-4-20250514)
        max_tokens: Maximum tokens in response
        temperature: Sampling temperature (0.0 = deterministic)
        timeout: Request timeout in seconds
        max_retries: Maximum retry attempts
        
    Returns:
        Tuple of (response_text, input_tokens, output_tokens, latency_ms)
        
    Raises:
        Exception: If all retries fail
    """
    client = _get_anthropic_client()
    
    start_time = time.time()
    retry_count = 0
    last_error = None
    
    for attempt in range(max_retries):
        try:
            logger.debug(f"LLM call attempt {attempt + 1}/{max_retries} to {model}")
            
            # Call Anthropic API
            response = await asyncio.wait_for(
                client.messages.create(
                    model=model,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    system=system_prompt,
                    messages=[
                        {"role": "user", "content": user_prompt}
                    ]
                ),
                timeout=timeout
            )
            
            # Extract response
            content = response.content[0].text
            
            # Calculate metrics
            latency_ms = int((time.time() - start_time) * 1000)
            input_tokens = response.usage.input_tokens
            output_tokens = response.usage.output_tokens
            
            logger.info(f"LLM call succeeded: {model} in {latency_ms}ms (in:{input_tokens}, out:{output_tokens})")
            
            return content, input_tokens, output_tokens, latency_ms
            
        except asyncio.TimeoutError:
            retry_count += 1
            last_error = f"Timeout after {timeout}s"
            logger.warning(f"LLM timeout on attempt {attempt + 1}: {last_error}")
            
        except Exception as e:
            retry_count += 1
            last_error = str(e)
            logger.warning(f"LLM error on attempt {attempt + 1}: {last_error}")
        
        # Wait before retry (except on last attempt)
        if attempt < max_retries - 1:
            await asyncio.sleep(RETRY_DELAY_SECONDS)
    
    # All retries failed
    error_msg = f"LLM call failed after {max_retries} attempts. Last error: {last_error}"
    logger.error(error_msg)
    raise Exception(error_msg)


def extract_json_from_response(response_text: str) -> Optional[Dict[str, Any]]:
    """
    Extract JSON from LLM response, handling markdown code blocks.
    
    Args:
        response_text: Raw LLM response text
        
    Returns:
        Parsed JSON dict, or None if parsing fails
    """
    try:
        # Try direct JSON parse first
        return json.loads(response_text)
    except json.JSONDecodeError:
        pass
    
    # Try to extract from markdown code block
    if "```json" in response_text:
        try:
            start = response_text.find("```json") + 7
            end = response_text.find("```", start)
            json_str = response_text[start:end].strip()
            return json.loads(json_str)
        except (json.JSONDecodeError, ValueError):
            pass
    
    # Try to extract from any code block
    if "```" in response_text:
        try:
            start = response_text.find("```") + 3
            # Skip language identifier if present
            newline = response_text.find("\n", start)
            if newline > start:
                start = newline + 1
            end = response_text.find("```", start)
            json_str = response_text[start:end].strip()
            return json.loads(json_str)
        except (json.JSONDecodeError, ValueError):
            pass
    
    logger.warning("Failed to extract JSON from response")
    return None


async def call_llm_with_json_response(
    system_prompt: str,
    user_prompt: str,
    model: str = "claude-sonnet-4-20250514",
    max_tokens: int = AGENT_MAX_TOKENS,
    temperature: float = 0.0,
    timeout: int = LLM_TIMEOUT_SECONDS,
    max_retries: int = MAX_RETRIES
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """
    Call LLM and parse JSON response.
    
    Args:
        system_prompt: System message
        user_prompt: User message
        model: Model identifier
        max_tokens: Maximum tokens
        temperature: Sampling temperature
        timeout: Request timeout
        max_retries: Maximum retries
        
    Returns:
        Tuple of (parsed_json, metadata_dict)
        
    Raises:
        Exception: If LLM call fails or JSON parsing fails
    """
    # Call LLM
    response_text, input_tokens, output_tokens, latency_ms = await call_llm(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        model=model,
        max_tokens=max_tokens,
        temperature=temperature,
        timeout=timeout,
        max_retries=max_retries
    )
    
    # Extract JSON
    parsed_json = extract_json_from_response(response_text)
    
    if parsed_json is None:
        raise Exception(f"Failed to parse JSON from LLM response. Response: {response_text[:500]}")
    
    metadata = {
        "provider": "anthropic",
        "model": model,
        "latency_ms": latency_ms,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "token_estimate": input_tokens + output_tokens,
        "retry_count": 0,
        "fallback_used": False
    }
    
    return parsed_json, metadata


def get_llm_model_for_agent(agent_name: str) -> str:
    """
    Get LLM model for an agent from environment variables.
    
    Args:
        agent_name: Agent identifier
        
    Returns:
        Model identifier
    """
    # Default model
    default_model = "claude-sonnet-4-20250514"
    
    # Check for agent-specific override
    env_var = f"{agent_name.upper()}_MODEL"
    return os.getenv(env_var, default_model)


async def cleanup_all_clients():
    """
    Cleanup LLM clients (close connections, etc.)
    """
    global _anthropic_client
    
    if _anthropic_client is not None:
        try:
            await _anthropic_client.close()
            logger.info("Anthropic client closed")
        except Exception as e:
            logger.warning(f"Error closing Anthropic client: {e}")
        finally:
            _anthropic_client = None
