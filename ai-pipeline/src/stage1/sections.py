"""Shared resume/JD section heading patterns."""

from __future__ import annotations

import re


SECTION_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("summary", re.compile(
        r"^(?:#{1,3}\s*)?(?:summary|professional\s+summary|profile|objective|about\s+me|career\s+summary)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
    ("experience", re.compile(
        r"^(?:#{1,3}\s*)?(?:experience|work\s+experience|professional\s+experience|employment|work\s+history)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
    ("education", re.compile(
        r"^(?:#{1,3}\s*)?(?:education|academic|qualifications|degrees?)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
    ("skills", re.compile(
        r"^(?:#{1,3}\s*)?(?:skills|technical\s+skills|core\s+competencies|technologies|tech\s+stack|tools)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
    ("projects", re.compile(
        r"^(?:#{1,3}\s*)?(?:projects|personal\s+projects|key\s+projects|side\s+projects)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
    ("certifications", re.compile(
        r"^(?:#{1,3}\s*)?(?:certifications?|licenses?|credentials?)"
        r"(?:\s*[&/,]\s*\w+)*\s*:?\s*$",
        re.IGNORECASE,
    )),
]
