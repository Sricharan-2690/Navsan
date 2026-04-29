"""
Helper Utilities

Common utility functions used across the pipeline.
"""
import re
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# Filler words to remove from transcripts
FILLER_WORDS = {
    "um", "uh", "like", "you know", "i mean", "sort of", "kind of",
    "basically", "actually", "literally", "honestly", "right",
    "so", "well", "yeah", "okay", "ok"
}


def remove_filler_words(text: str) -> str:
    """
    Remove common filler words from text.
    
    Args:
        text: Input text
        
    Returns:
        Text with filler words removed
    """
    if not text:
        return text
    
    # Convert to lowercase for matching
    words = text.split()
    filtered_words = [
        word for word in words
        if word.lower().strip(",.!?;:") not in FILLER_WORDS
    ]
    
    return " ".join(filtered_words)


def normalize_whitespace(text: str) -> str:
    """
    Normalize whitespace in text (collapse multiple spaces, remove leading/trailing).
    
    Args:
        text: Input text
        
    Returns:
        Normalized text
    """
    if not text:
        return text
    
    # Replace multiple whitespace with single space
    text = re.sub(r'\s+', ' ', text)
    
    # Remove leading/trailing whitespace
    return text.strip()


def extract_candidate_turns(transcript: str) -> str:
    """
    Extract only candidate turns from a transcript.
    
    Assumes format like:
    "Interviewer: Question\nCandidate: Answer\n..."
    
    Args:
        transcript: Full transcript text
        
    Returns:
        Candidate turns only
    """
    if not transcript:
        return ""
    
    lines = transcript.split('\n')
    candidate_lines = []
    
    for line in lines:
        line = line.strip()
        if line.lower().startswith('candidate:'):
            # Remove "Candidate:" prefix
            candidate_text = line[len('candidate:'):].strip()
            candidate_lines.append(candidate_text)
    
    return "\n".join(candidate_lines)


def count_words(text: str) -> int:
    """
    Count words in text.
    
    Args:
        text: Input text
        
    Returns:
        Word count
    """
    if not text:
        return 0
    
    return len(text.split())


def truncate_text(text: str, max_words: int = 1000) -> str:
    """
    Truncate text to maximum word count.
    
    Args:
        text: Input text
        max_words: Maximum number of words
        
    Returns:
        Truncated text
    """
    if not text:
        return text
    
    words = text.split()
    
    if len(words) <= max_words:
        return text
    
    return " ".join(words[:max_words]) + "..."


def extract_json_from_text(text: str) -> Optional[Dict[str, Any]]:
    """
    Extract JSON object from text that may contain markdown or other formatting.
    
    Args:
        text: Text potentially containing JSON
        
    Returns:
        Parsed JSON dict or None
    """
    import json
    
    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    
    # Try to find JSON in code blocks
    patterns = [
        r'```json\s*(.*?)\s*```',
        r'```\s*(.*?)\s*```',
        r'\{.*\}',
    ]
    
    for pattern in patterns:
        match = re.search(pattern, text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                continue
    
    return None


def safe_get(dictionary: Dict[str, Any], key: str, default: Any = None) -> Any:
    """
    Safely get value from dictionary with default.
    
    Args:
        dictionary: Dictionary to query
        key: Key to look up
        default: Default value if key not found
        
    Returns:
        Value or default
    """
    if not isinstance(dictionary, dict):
        return default
    
    return dictionary.get(key, default)


def safe_float(value: Any, default: float = 0.0) -> float:
    """
    Safely convert value to float.
    
    Args:
        value: Value to convert
        default: Default if conversion fails
        
    Returns:
        Float value
    """
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def safe_int(value: Any, default: int = 0) -> int:
    """
    Safely convert value to int.
    
    Args:
        value: Value to convert
        default: Default if conversion fails
        
    Returns:
        Int value
    """
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def clamp(value: float, min_val: float, max_val: float) -> float:
    """
    Clamp value to range [min_val, max_val].
    
    Args:
        value: Value to clamp
        min_val: Minimum value
        max_val: Maximum value
        
    Returns:
        Clamped value
    """
    return max(min_val, min(max_val, value))


def format_duration_ms(milliseconds: int) -> str:
    """
    Format duration in milliseconds to human-readable string.
    
    Args:
        milliseconds: Duration in milliseconds
        
    Returns:
        Formatted string (e.g., "1.5s", "250ms")
    """
    if milliseconds < 1000:
        return f"{milliseconds}ms"
    else:
        seconds = milliseconds / 1000
        return f"{seconds:.1f}s"


def merge_dicts(*dicts: Dict[str, Any]) -> Dict[str, Any]:
    """
    Merge multiple dictionaries (later dicts override earlier ones).
    
    Args:
        *dicts: Dictionaries to merge
        
    Returns:
        Merged dictionary
    """
    result = {}
    for d in dicts:
        if isinstance(d, dict):
            result.update(d)
    return result
