"""ResumeAnalyzer: parse resume text, extract skills, and detect sections.

All processing is local. No API calls.
"""

import hashlib
import re
from dataclasses import dataclass, field

from .nlp import extract_skills_from_text
from .sections import SECTION_PATTERNS


@dataclass
class ResumeSection:
    name: str
    start_line: int
    end_line: int
    text: str
    bullets: list[str] = field(default_factory=list)


@dataclass
class ResumeAnalysis:
    skills: list[str]
    sections: dict[str, ResumeSection]
    experience_entries: list[dict]
    education_entries: list[dict]
    has_contact_info: bool
    has_summary: bool
    bullet_count: int
    bullets_with_metrics: int
    word_count: int
    resume_hash: str
    embedding: list[float] | None = None


# Patterns for measurable achievements in bullets
_METRIC_PATTERNS = [
    re.compile(r'\d+%'),
    re.compile(r'\$[\d,]+'),
    re.compile(r'\d+x'),
    re.compile(r'(?:increased|reduced|improved|decreased|grew|saved|generated|managed|led|delivered).*\d+', re.IGNORECASE),
    re.compile(r'\d+\+?\s*(?:users?|customers?|clients?|engineers?|developers?|team\s+members?)', re.IGNORECASE),
]


class ResumeAnalyzer:
    """Extracts structured data from resume text. No API calls."""

    def analyze(self, resume_text: str) -> ResumeAnalysis:
        lines = resume_text.split("\n")
        sections = self._detect_sections(lines)
        skills = extract_skills_from_text(resume_text)
        experience_entries = self._parse_experience(sections.get("experience"))
        education_entries = self._parse_education(sections.get("education"))
        has_contact = self._has_contact_info(resume_text)
        has_summary = "summary" in sections

        all_bullets = []
        for section in sections.values():
            all_bullets.extend(section.bullets)

        bullets_with_metrics = sum(
            1 for b in all_bullets if any(p.search(b) for p in _METRIC_PATTERNS)
        )

        return ResumeAnalysis(
            skills=skills,
            sections=sections,
            experience_entries=experience_entries,
            education_entries=education_entries,
            has_contact_info=has_contact,
            has_summary=has_summary,
            bullet_count=len(all_bullets),
            bullets_with_metrics=bullets_with_metrics,
            word_count=len(resume_text.split()),
            resume_hash=hashlib.sha256(resume_text.encode()).hexdigest(),
        )

    def _detect_sections(self, lines: list[str]) -> dict[str, ResumeSection]:
        sections: dict[str, ResumeSection] = {}
        current_section: str | None = None
        current_start = 0
        current_lines: list[str] = []
        current_bullets: list[str] = []
        _in_bullet = False  # tracks whether previous line was a bullet (for continuations)

        for i, line in enumerate(lines):
            stripped = line.strip()
            matched_section = None
            for section_name, pattern in SECTION_PATTERNS:
                if pattern.match(stripped):
                    matched_section = section_name
                    break

            # Also check after stripping non-alphanumeric chars (handles
            # invisible Unicode chars that pdfplumber sometimes extracts)
            if not matched_section and stripped:
                cleaned = re.sub(r'[^\w\s&/,:#]', '', stripped).strip()
                if cleaned != stripped:
                    for section_name, pattern in SECTION_PATTERNS:
                        if pattern.match(cleaned):
                            matched_section = section_name
                            break

            if matched_section:
                if current_section:
                    sections[current_section] = ResumeSection(
                        name=current_section, start_line=current_start,
                        end_line=i - 1, text="\n".join(current_lines).strip(),
                        bullets=current_bullets,
                    )
                current_section = matched_section
                current_start = i + 1
                current_lines = []
                current_bullets = []
                _in_bullet = False
            elif current_section:
                current_lines.append(line)
                is_bullet_line = bool(
                    re.match(r"^\s*[•\-\*▪◦]\s+", stripped)
                    or re.match(r"^\s*\d+[.)]\s+", stripped)
                )
                if is_bullet_line:
                    current_bullets.append(stripped.lstrip("•-*▪◦ ").lstrip("0123456789.)").strip())
                    _in_bullet = True
                elif _in_bullet and stripped and current_bullets:
                    # Continuation line: not a bullet, not a section header, not blank.
                    # Append to the previous bullet if it looks like a wrapped line
                    # (starts lowercase, or previous bullet ends without terminal punctuation).
                    prev = current_bullets[-1]
                    if (stripped[0].islower()
                            or not prev.endswith((".", "!", "?", ":", ";"))):
                        current_bullets[-1] = prev + " " + stripped
                    else:
                        _in_bullet = False
                else:
                    _in_bullet = False

        if current_section:
            sections[current_section] = ResumeSection(
                name=current_section, start_line=current_start,
                end_line=len(lines) - 1, text="\n".join(current_lines).strip(),
                bullets=current_bullets,
            )
        return sections

    def _parse_experience(self, section: ResumeSection | None) -> list[dict]:
        if not section:
            return []
        entries: list[dict] = []
        date_pattern = re.compile(
            r'(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s*\d{4}'
            r'|(?:20\d{2}|19\d{2})\s*[-–—]\s*(?:20\d{2}|19\d{2}|present|current)',
            re.IGNORECASE,
        )
        current_entry: dict | None = None
        for line in section.text.split("\n"):
            stripped = line.strip()
            if not stripped:
                continue
            if date_pattern.search(stripped):
                if current_entry:
                    entries.append(current_entry)
                current_entry = {"header": stripped, "bullets": []}
            elif current_entry and re.match(r"^\s*[•\-\*▪]\s+", stripped):
                current_entry["bullets"].append(stripped.lstrip("•-*▪ ").strip())
        if current_entry:
            entries.append(current_entry)
        return entries

    def _parse_education(self, section: ResumeSection | None) -> list[dict]:
        if not section:
            return []
        entries: list[dict] = []
        degree_pattern = re.compile(
            r'(?:bachelor|master|phd|ph\.d|doctorate|mba|b\.s|m\.s|b\.tech|m\.tech|'
            r'b\.e|m\.e|b\.sc|m\.sc|associate|diploma)',
            re.IGNORECASE,
        )
        for line in section.text.split("\n"):
            stripped = line.strip()
            if stripped and degree_pattern.search(stripped):
                entries.append({"text": stripped})
        return entries

    def _has_contact_info(self, text: str) -> bool:
        has_email = bool(re.search(r'[\w.-]+@[\w.-]+\.\w+', text))
        has_phone = bool(re.search(r'(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}', text))
        has_linkedin = bool(re.search(r'linkedin\.com/in/', text, re.IGNORECASE))
        return has_email or has_phone or has_linkedin
