"""
Prompt loader utility for AI agents.

This module provides functionality to load agent prompts from text files
and cache them for efficient access.
"""
from pathlib import Path
from typing import Dict
import logging

logger = logging.getLogger(__name__)

# Cache for loaded prompts
_PROMPT_CACHE: Dict[str, str] = {}

def load_prompt(agent_name: str) -> str:
    """
    Load prompt from text file.
    
    Args:
        agent_name: Name of agent (e.g., "consistency_checker", "depth_analyzer")
    
    Returns:
        Prompt text
        
    Raises:
        FileNotFoundError: If prompt file doesn't exist
    """
    if agent_name in _PROMPT_CACHE:
        return _PROMPT_CACHE[agent_name]
    
    prompt_file = Path(__file__).parent / f"{agent_name}.txt"
    
    if not prompt_file.exists():
        raise FileNotFoundError(f"Prompt file not found: {prompt_file}")
    
    try:
        prompt_text = prompt_file.read_text(encoding="utf-8")
        _PROMPT_CACHE[agent_name] = prompt_text
        
        logger.debug(f"Loaded prompt for {agent_name} ({len(prompt_text)} chars)")
        
        return prompt_text
        
    except Exception as e:
        logger.error(f"Failed to load prompt for {agent_name}: {e}")
        raise

def clear_cache():
    """Clear the prompt cache. Useful for testing or reloading prompts."""
    global _PROMPT_CACHE
    _PROMPT_CACHE.clear()
    logger.debug("Prompt cache cleared")

def get_available_prompts() -> list[str]:
    """
    Get list of available prompt files.
    
    Returns:
        List of agent names that have prompt files
    """
    prompt_dir = Path(__file__).parent
    prompt_files = prompt_dir.glob("*.txt")
    return [f.stem for f in prompt_files if f.is_file()]

# Agent name mappings (for backward compatibility)
AGENT_MAPPING = {
    "agent_1": "consistency_checker",
    "agent_2": "depth_analyzer", 
    "agent_3": "risk_analyzer",
    "agent_4": "career_progression",
    "agent_5": "skills_assessor"
}

def load_agent_prompt(agent_id: str) -> str:
    """
    Load prompt by agent ID (agent_1, agent_2, etc.) or agent name.
    
    Args:
        agent_id: Either agent ID (agent_1) or agent name (consistency_checker)
        
    Returns:
        Prompt text
    """
    # Map agent_X to actual agent name if needed
    agent_name = AGENT_MAPPING.get(agent_id, agent_id)
    return load_prompt(agent_name)