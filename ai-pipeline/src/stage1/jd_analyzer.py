"""JDAnalyzer: parse job descriptions, extract requirements, and detect sections.

Handles the wild variation in JD formatting:
  - Clean "Requirements" / "Nice to Have" sections
  - Prose paragraphs with no headers
  - Bullets, numbered lists, comma-separated inline text
  - Markdown headers, ALL CAPS headers, title-case headers

"""

import hashlib
import re
from dataclasses import dataclass

from .nlp import extract_skills_from_text


@dataclass
class JDAnalysis:
    required_skills: list[str]
    preferred_skills: list[str]
    all_skills: list[str]
    responsibilities: list[str]
    requirements_text: str
    preferred_text: str
    experience_level: str | None
    min_years: int | None
    has_structured_sections: bool
    description_quality: str  # rich / basic / sparse
    jd_hash: str
    embedding: list[float] | None = None


# Section name variations grouped by semantic meaning
_REQUIRED_SECTION_NAMES = [
    "requirements", "required", "required qualifications", "required skills",
    "minimum qualifications", "must have", "must-have", "what you need",
    "what you'll need", "what we're looking for", "what we need",
    "qualifications", "basic qualifications", "who you are",
    "your background", "what you bring", "key requirements",
]

_PREFERRED_SECTION_NAMES = [
    "preferred", "preferred qualifications", "nice to have", "nice-to-have",
    "bonus", "bonus qualifications", "preferred skills", "desired",
    "desired qualifications", "additional qualifications", "plus",
    "it would be great if", "even better if", "ideally you have",
]

_RESPONSIBILITY_SECTION_NAMES = [
    "responsibilities", "what you'll do", "what you will do",
    "role", "the role", "about the role", "job description",
    "what you'll work on", "your impact", "key responsibilities",
    "duties", "day to day", "day-to-day",
]

# Years of experience extraction
_YEARS_PATTERN = re.compile(
    r'(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:experience|exp)',
    re.IGNORECASE,
)

# Experience level keywords
_LEVEL_PATTERNS = {
    "entry": re.compile(r'\b(?:entry[- ]level|junior|jr|new\s+grad|0-2\s+years?|fresh)\b', re.IGNORECASE),
    "mid": re.compile(r'\b(?:mid[- ]level|mid[- ]senior|3-5\s+years?|2-4\s+years?)\b', re.IGNORECASE),
    "senior": re.compile(r'\b(?:senior|sr|5\+\s+years?|6-8\s+years?|7\+\s+years?)\b', re.IGNORECASE),
    "lead": re.compile(r'\b(?:lead|principal|staff|architect|8\+\s+years?|10\+\s+years?)\b', re.IGNORECASE),
}


class JDAnalyzer:
    """Extracts structured data from job description text. No API calls."""

    def analyze(self, jd_text: str) -> JDAnalysis:
        if not jd_text or len(jd_text.strip()) < 20:
            return JDAnalysis(
                required_skills=[], preferred_skills=[], all_skills=[],
                responsibilities=[], requirements_text="", preferred_text="",
                experience_level=None, min_years=None,
                has_structured_sections=False, description_quality="sparse",
                jd_hash=hashlib.sha256((jd_text or "").encode()).hexdigest(),
            )

        # Extract sections
        sections = self._extract_sections(jd_text)
        has_structure = len(sections) >= 2

        # Get section texts
        req_text = self._get_section_text(sections, _REQUIRED_SECTION_NAMES)
        pref_text = self._get_section_text(sections, _PREFERRED_SECTION_NAMES)
        resp_text = self._get_section_text(sections, _RESPONSIBILITY_SECTION_NAMES)

        # Extract skills from each section separately
        # If no structured sections, extract from full text
        if req_text:
            required_skills = extract_skills_from_text(req_text)
        else:
            # No clear requirements section — extract from full text
            required_skills = extract_skills_from_text(jd_text)

        preferred_skills = extract_skills_from_text(pref_text) if pref_text else []

        # Remove overlap — if a skill appears in both, keep it only in required
        preferred_skills = [s for s in preferred_skills if s not in required_skills]

        all_skills = sorted(set(required_skills + preferred_skills))

        # Extract responsibilities as bullet points
        responsibilities = self._extract_bullets(resp_text) if resp_text else []

        # Experience level detection
        experience_level = self._detect_level(jd_text)
        min_years = self._extract_min_years(jd_text)

        # Quality assessment
        quality = self._assess_quality(jd_text, has_structure)

        return JDAnalysis(
            required_skills=required_skills,
            preferred_skills=preferred_skills,
            all_skills=all_skills,
            responsibilities=responsibilities,
            requirements_text=req_text,
            preferred_text=pref_text,
            experience_level=experience_level,
            min_years=min_years,
            has_structured_sections=has_structure,
            description_quality=quality,
            jd_hash=hashlib.sha256(jd_text.encode()).hexdigest(),
        )

    def _extract_sections(self, text: str) -> dict[str, str]:
        """Extract named sections from JD text.

        Handles: markdown headers, ALL CAPS, title case, "What you'll do:" format.
        """
        lines = text.split("\n")
        sections: dict[str, str] = {}
        current_header: str | None = None
        current_lines: list[str] = []

        # Patterns that indicate a section header
        header_patterns = [
            re.compile(r'^#{1,3}\s+(.+)$'),                    # ## Header
            re.compile(r'^([A-Z][A-Z\s/&]{2,})\s*:?\s*$'),     # ALL CAPS HEADER
            re.compile(r'^([A-Z][\w\s\']+):$'),                 # Title Case:
            re.compile(r'^((?:What|Who|How|About|Your|The|Key|Basic|Minimum|Preferred|Nice)\s.+?)\s*:?\s*$', re.IGNORECASE),
        ]

        for line in lines:
            stripped = line.strip()
            if not stripped:
                if current_header:
                    current_lines.append("")
                continue

            matched_header = None
            for pattern in header_patterns:
                m = pattern.match(stripped)
                if m:
                    matched_header = m.group(1).strip().lower()
                    break

            if matched_header:
                if current_header:
                    sections[current_header] = "\n".join(current_lines).strip()
                current_header = matched_header
                current_lines = []
            elif current_header:
                current_lines.append(line)
            else:
                # Before first header — treat as intro/description
                if "intro" not in sections:
                    sections["intro"] = ""
                sections["intro"] = sections.get("intro", "") + line + "\n"

        if current_header:
            sections[current_header] = "\n".join(current_lines).strip()

        return sections

    def _get_section_text(self, sections: dict[str, str], names: list[str]) -> str:
        """Find section text matching any of the given names (fuzzy match)."""
        for section_key, section_text in sections.items():
            for name in names:
                if name in section_key or section_key in name:
                    return section_text
            # Also check if section key contains a key word
            key_words = {"require", "prefer", "nice", "bonus", "responsib", "what you"}
            for kw in key_words:
                if kw in section_key:
                    for name in names:
                        if kw in name:
                            return section_text
        return ""

    def _extract_bullets(self, text: str) -> list[str]:
        """Extract bullet points from text. Handles •, -, *, numbered lists."""
        bullets = []
        for line in text.split("\n"):
            stripped = line.strip()
            if re.match(r"^[•\-\*▪◦]\s+", stripped):
                bullets.append(stripped.lstrip("•-*▪◦ ").strip())
            elif re.match(r"^\d+[.)]\s+", stripped):
                bullets.append(re.sub(r"^\d+[.)]\s+", "", stripped).strip())
            elif stripped and len(stripped) > 20 and not stripped.endswith(":"):
                # Could be a sentence-style requirement (no bullet marker)
                bullets.append(stripped)
        return bullets

    def _detect_level(self, text: str) -> str | None:
        """Detect experience level from JD text."""
        # Check most specific first
        for level in ["lead", "senior", "mid", "entry"]:
            if _LEVEL_PATTERNS[level].search(text):
                return level
        return None

    def _extract_min_years(self, text: str) -> int | None:
        """Extract minimum years of experience."""
        matches = _YEARS_PATTERN.findall(text)
        if matches:
            return min(int(m) for m in matches)
        return None

    def _assess_quality(self, text: str, has_structure: bool) -> str:
        """Assess JD quality: rich, basic, or sparse."""
        char_count = len(text)
        if char_count >= 300 and has_structure:
            return "rich"
        elif char_count >= 100:
            return "basic"
        return "sparse"
