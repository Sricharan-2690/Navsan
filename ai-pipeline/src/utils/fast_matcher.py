"""
fast_matcher.py
High-performance text matching utility using pre-compiled regex.

Replaces repeated lexicon scans with a single-pass regex matcher,
reducing text processing from O(n*m) to O(n) where:
- n = text length
- m = lexicon size

Performance: ~100x faster than naive iteration for large lexicons.
"""

import re
from typing import List, Set, Optional


class FastMatcher:
    """
    Pre-compiled regex matcher for efficient skill/topic extraction.
    
    Usage:
        matcher = FastMatcher(["Python", "AWS", "Docker"])
        matches = matcher.get_matches(resume_text)
        # Returns: {"python", "aws", "docker"}
    """
    
    def __init__(self, lexicon: List[str]):
        """
        Initialize matcher with a lexicon of terms to match.
        
        Args:
            lexicon: List of terms/skills to match (case-insensitive)
        """
        # 1. Precompute normalized list and set for O(1) lookups
        self.lexicon = [item.lower().strip() for item in lexicon if item and item.strip()]
        self.lexicon_set = set(self.lexicon)
        
        if not self.lexicon:
            self.regex = None
            return
        
        # 2. Build a single optimized regex for phrase/substring matching
        # This handles multi-word skills (e.g., "Distributed Systems") in one pass
        # Sort by length (longest first) to match longer phrases before shorter ones
        sorted_lexicon = sorted(self.lexicon, key=len, reverse=True)
        pattern = "|".join(re.escape(item) for item in sorted_lexicon)
        
        # Use word boundaries to avoid partial matches (e.g., "Java" shouldn't match "JavaScript")
        self.regex = re.compile(rf"\b({pattern})\b", re.IGNORECASE)
    
    def get_matches(self, text: str) -> Set[str]:
        """
        Find all lexicon terms present in the text.
        
        Args:
            text: Text to search (resume, JD, transcript, etc.)
        
        Returns:
            Set of matched terms (lowercase, normalized)
        """
        if not text or not self.regex:
            return set()
        
        # Single pass scan over text
        matches = self.regex.findall(text)
        return {m.lower() for m in matches}
    
    def count_matches(self, text: str) -> int:
        """Count how many lexicon terms are present in the text."""
        return len(self.get_matches(text))
    
    def has_match(self, text: str, term: str) -> bool:
        """Check if a specific term is present in the text."""
        if not text or not term:
            return False
        term_lower = term.lower().strip()
        return term_lower in self.get_matches(text)


class MultiMatcher:
    """
    Manages multiple FastMatcher instances for different categories.
    
    Usage:
        matcher = MultiMatcher({
            "skills": ["Python", "AWS"],
            "tools": ["Docker", "Kubernetes"]
        })
        results = matcher.get_all_matches(text)
        # Returns: {"skills": {"python", "aws"}, "tools": {"docker"}}
    """
    
    def __init__(self, lexicons: dict[str, List[str]]):
        """
        Initialize with multiple lexicons.
        
        Args:
            lexicons: Dict mapping category names to lexicon lists
        """
        self.matchers = {
            category: FastMatcher(lexicon)
            for category, lexicon in lexicons.items()
        }
    
    def get_all_matches(self, text: str) -> dict[str, Set[str]]:
        """
        Get matches for all categories.
        
        Returns:
            Dict mapping category names to sets of matched terms
        """
        return {
            category: matcher.get_matches(text)
            for category, matcher in self.matchers.items()
        }
    
    def get_category_matches(self, text: str, category: str) -> Set[str]:
        """Get matches for a specific category."""
        matcher = self.matchers.get(category)
        if not matcher:
            return set()
        return matcher.get_matches(text)


#  Convenience Functions 

def quick_match(text: str, terms: List[str]) -> Set[str]:
    """
    Quick one-off matching without creating a persistent matcher.
    
    Use this for one-time matches. For repeated matching, create a
    FastMatcher instance and reuse it.
    """
    matcher = FastMatcher(terms)
    return matcher.get_matches(text)


def match_count(text: str, terms: List[str]) -> int:
    """Quick count of how many terms are present in text."""
    return len(quick_match(text, terms))
