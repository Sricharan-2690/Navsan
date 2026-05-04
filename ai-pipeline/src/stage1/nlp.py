"""spaCy NLP pipeline — shared across ResumeAnalyzer and JDAnalyzer.

Handles skill extraction using both spaCy NER and taxonomy pattern matching.
The taxonomy handles aliases (K8s→Kubernetes, JS→JavaScript) so the same skill
expressed differently in a resume and JD resolves to the same canonical name.
"""

from __future__ import annotations

import re
import logging

from .skill_taxonomy import ALIAS_TO_CANONICAL, resolve_skill

logger = logging.getLogger(__name__)
_nlp = None

# Aliases too ambiguous for Pass 1 pattern matching — handled in Pass 3 with context
_SKIP_IN_PASS1 = frozenset({"go", "r", "c"})


def get_nlp():
    """Get or load the spaCy model. Lazy-loaded to avoid startup cost in tests."""
    global _nlp
    if _nlp is None:
        try:
            import spacy
            _nlp = spacy.load("en_core_web_sm")
        except Exception as e:
            logger.warning("spaCy model unavailable, falling back to taxonomy-only skill extraction: %s", e)
            _nlp = False
    return _nlp


def extract_skills_from_text(text: str) -> list[str]:
    """Extract skills from text using taxonomy matching + spaCy NER.

    Returns canonical skill names (deduplicated, alias-resolved).
    Uses a multi-pass approach:
      1. Exact phrase matching against taxonomy aliases (longest-first)
      2. spaCy NER for technology entities
      3. N-gram extraction for multi-word skills
    """
    if not text or len(text.strip()) < 10:
        return []

    text_lower = text.lower()
    found: set[str] = set()

    # Pass 1: Exact taxonomy matching (longest aliases first to avoid partial matches)
    # Sort aliases by length descending so "machine learning" matches before "machine"
    sorted_aliases = sorted(ALIAS_TO_CANONICAL.keys(), key=len, reverse=True)

    for alias in sorted_aliases:
        if alias in _SKIP_IN_PASS1:
            continue

        # Word boundary matching to avoid "go" matching inside "google"
        # For short aliases (<=2 chars), require stricter boundaries
        if len(alias) <= 2:
            pattern = rf'(?<![a-zA-Z]){re.escape(alias)}(?![a-zA-Z])'
        else:
            pattern = rf'\b{re.escape(alias)}\b'

        if re.search(pattern, text_lower):
            canonical = ALIAS_TO_CANONICAL[alias]
            found.add(canonical)

    # Pass 2: spaCy NER for technology/product entities not in taxonomy
    nlp = get_nlp()
    if nlp:
        doc = nlp(text[:12000])  # limit to 12K chars for performance (avg JD ~6.5K)

        for ent in doc.ents:
            if ent.label_ in ("PRODUCT", "ORG", "GPE"):
                # Skip very short entities that are likely false positives (e.g., "GO" from "MONOPOLY GO!")
                if len(ent.text.strip()) <= 2:
                    continue
                resolved = resolve_skill(ent.text)
                if resolved:
                    found.add(resolved)

    # Pass 3: Context-aware matching for ambiguous short terms
    if "Go" not in found:
        go_pattern = re.compile(r'\bGo\b(?:\s+(?:language|programming|developer|engineer|backend|service|module|goroutine|concurrency))', re.IGNORECASE)
        if go_pattern.search(text):
            found.add("Go")

    if "R" not in found:
        r_pattern = re.compile(r'\bR\b(?:\s+(?:language|programming|statistical|statistics|data|ggplot|tidyverse|cran|package|shiny))', re.IGNORECASE)
        if r_pattern.search(text):
            found.add("R")

    if "C" not in found:
        c_pattern = re.compile(r'\bC\b(?:\s+(?:language|programming|compiler|pointer|memory|malloc|struct))', re.IGNORECASE)
        if c_pattern.search(text):
            found.add("C")

    return sorted(found)


def extract_section_text(text: str, section_names: list[str]) -> str:
    """Extract text under a specific section heading.

    Handles common formats:
      - "## Requirements" (markdown)
      - "REQUIREMENTS:" (all caps with colon)
      - "Requirements" (standalone line)
      - "What you'll need" (conversational)
    """
    lines = text.split("\n")
    capturing = False
    captured: list[str] = []

    # Build regex pattern for section headers
    patterns = []
    for name in section_names:
        patterns.append(rf'(?:^#{1,3}\s*)?{re.escape(name)}[\s:]*$')

    header_re = re.compile("|".join(patterns), re.IGNORECASE)

    # Pattern to detect ANY section header (to know when current section ends)
    any_header_re = re.compile(
        r'^(?:#{1,3}\s+\w|[A-Z][A-Z\s]{2,}:?\s*$|(?:what|who|how|why|about|our)\s)',
        re.IGNORECASE,
    )

    for line in lines:
        stripped = line.strip()

        if header_re.match(stripped):
            capturing = True
            continue

        if capturing:
            if stripped and any_header_re.match(stripped) and not header_re.match(stripped):
                break
            captured.append(line)

    return "\n".join(captured).strip()
