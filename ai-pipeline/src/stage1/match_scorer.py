"""Multi-factor job match scorer — computes how well a resume matches a job.

Factors (with configurable weights):
  1. Skills overlap      — canonical skill matching via taxonomy
  2. Experience fit      — years of experience vs JD requirement
  3. Semantic similarity — optional embedding cosine similarity
  4. Education fit       — degree level match
  5. Seniority fit       — experience_level alignment

Each factor returns a 0.0–1.0 score. The composite score is the weighted sum,
scaled to 0–100 for display.

Design principles:
  - Conservative scoring: missing non-semantic factors score 0.5 (neutral), not
    1.0 (optimistic). Semantic scoring is disabled unless embeddings are wired.
  - No false precision: scores are rounded to integers.
  - Transparent: each sub-score is returned so the frontend can show a breakdown.
"""

import os
import re
from dataclasses import dataclass
from datetime import datetime

from .nlp import extract_skills_from_text
from .sections import SECTION_PATTERNS
from .skill_taxonomy import resolve_skills


def _strip_html(text: str) -> str:
    """Strip HTML tags and entities for cleaner NLP extraction."""
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'&\w+;', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()

# ─── Configurable Weights ────────────────────────────────────────────────────

WEIGHT_SKILLS = float(os.environ.get("MATCH_WEIGHT_SKILLS", "0.65"))
WEIGHT_EXPERIENCE = float(os.environ.get("MATCH_WEIGHT_EXPERIENCE", "0.20"))
WEIGHT_SEMANTIC = float(os.environ.get("MATCH_WEIGHT_SEMANTIC", "0.0"))
WEIGHT_EDUCATION = float(os.environ.get("MATCH_WEIGHT_EDUCATION", "0.07"))
WEIGHT_SENIORITY = float(os.environ.get("MATCH_WEIGHT_SENIORITY", "0.08"))

# When we can't compute a factor (missing data), use this neutral score
NEUTRAL_SCORE = 0.5

# ─── Education Level Hierarchy ───────────────────────────────────────────────

EDUCATION_LEVELS = {
    "high_school": 1,
    "associate": 2,
    "bachelor": 3,
    "master": 4,
    "phd": 5,
}

_DEGREE_PATTERNS = [
    (re.compile(r'\b(?:ph\.?d|doctorate|doctoral)\b', re.I), "phd"),
    (re.compile(r'\b(?:m\.?s\.?|m\.?tech|m\.?e\.?|m\.?sc|master|mba|m\.?eng)\b', re.I), "master"),
    (re.compile(r'\b(?:b\.?s\.?|b\.?tech|b\.?e\.?|b\.?sc|b\.?eng|bachelor|undergraduate|baccalaureate)\b', re.I), "bachelor"),
    (re.compile(r'\b(?:associate|a\.?s\.?|a\.?a\.?|diploma|2[- ]year)\b', re.I), "associate"),
    (re.compile(r'\b(?:high\s*school|ged|hsc|12th)\b', re.I), "high_school"),
]

# ─── Experience Year Extraction ──────────────────────────────────────────────

_YEARS_EXPERIENCE_PATTERNS = [
    # "5+ years of experience"
    re.compile(r'(\d{1,2})\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp|relevant)', re.I),
    # "5-7 years"
    re.compile(r'(\d{1,2})\s*[-–—]\s*\d{1,2}\s*(?:years?|yrs?)', re.I),
    # "minimum 5 years"
    re.compile(r'(?:minimum|min|at\s+least)\s*(?:of\s+)?(\d{1,2})\s*(?:years?|yrs?)', re.I),
]

_DATE_RANGE_PATTERN = re.compile(
    r'(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+)?'
    r'(20\d{2}|19\d{2})'
    r'\s*[-–—]\s*'
    r'(?:(20\d{2}|19\d{2})|(present|current|now))',
    re.I,
)

# ─── Seniority Level Mapping ────────────────────────────────────────────────

SENIORITY_LEVELS = {
    "entry": 1,
    "mid": 2,
    "senior": 3,
    "lead": 4,
    "executive": 5,
}


# ─── Result (defined before MatchScore so forward references work) ───────────

@dataclass
class SkillScore:
    score: float  # 0.0-1.0
    available: bool
    matched: list[str]
    missing: list[str]
    resume_skills: list[str]
    jd_skills: list[str]

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "available": self.available,
            "matched": self.matched,
            "missing": self.missing,
            "resume_skills": self.resume_skills,
            "jd_skills": self.jd_skills,
        }


@dataclass
class ExperienceScore:
    score: float  # 0.0-1.0
    available: bool
    resume_years: float | None
    jd_min_years: int | None
    detail: str

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "available": self.available,
            "resume_years": self.resume_years,
            "jd_min_years": self.jd_min_years,
            "detail": self.detail,
        }


@dataclass
class EducationScore:
    score: float  # 0.0-1.0
    available: bool
    resume_level: str | None
    jd_required_level: str | None
    detail: str

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "available": self.available,
            "resume_level": self.resume_level,
            "jd_required_level": self.jd_required_level,
            "detail": self.detail,
        }


@dataclass
class SeniorityScore:
    score: float  # 0.0-1.0
    available: bool
    resume_level: str | None
    jd_level: str | None
    detail: str

    def to_dict(self) -> dict:
        return {
            "score": self.score,
            "available": self.available,
            "resume_level": self.resume_level,
            "jd_level": self.jd_level,
            "detail": self.detail,
        }


@dataclass
class MatchScore:
    overall: int  # 0-100, the display score
    skills: SkillScore
    experience: ExperienceScore
    education: EducationScore
    seniority: SeniorityScore
    semantic: float  # 0.0-1.0
    semantic_available: bool
    confidence: str  # "high" / "medium" / "low"
    factors_available: int  # how many factors had real data (vs neutral)
    factors_expected: int


# ─── Scorer ──────────────────────────────────────────────────────────────────

class JobMatchScorer:
    """Computes a multi-factor match score between a resume and a job."""

    def score(
        self,
        resume_text: str,
        jd_text: str,
        *,
        job_title: str | None = None,
        resume_skills: list[str] | None = None,
        jd_skills: list[str] | None = None,
        resume_experience_level: str | None = None,
        jd_experience_level: str | None = None,
        semantic_similarity: float | None = None,
    ) -> MatchScore:
        """Compute match score from resume text and JD text.

        Optional pre-extracted data can be passed to avoid re-extraction.
        """
        # Clean HTML from inputs (many JDs stored with HTML tags)
        jd_clean = _strip_html(jd_text)
        resume_clean = _strip_html(resume_text)

        # 1. Skills
        skill_result = self._score_skills(resume_clean, jd_clean, resume_skills, jd_skills)

        # 2. Experience years
        exp_result = self._score_experience(resume_clean, jd_clean)

        # 3. Education
        edu_result = self._score_education(resume_clean, jd_clean)

        # 4. Seniority (use job title for more accurate detection than JD body)
        seniority_text = f"{job_title or ''}\n{jd_clean}"
        sen_result = self._score_seniority(
            resume_clean, seniority_text, resume_experience_level, jd_experience_level
        )

        # 5. Semantic similarity. This factor is intentionally opt-in until a
        # real embedding pipeline is wired. Without this guard it becomes a
        # phantom neutral weight that drags strong matches down and props weak
        # matches up.
        semantic_available = semantic_similarity is not None
        semantic_score = semantic_similarity if semantic_available else 0.0

        # 6. Resume quality bonus (rewards evidence, never penalizes)
        quality_bonus = self._compute_quality_bonus(resume_clean, skill_result.matched)

        # Count how many factors had real data.
        factors_available = sum([
            skill_result.available,
            exp_result.available,
            edu_result.available,
            sen_result.available,
            semantic_available,
        ])

        # Weighted composite
        semantic_weight = WEIGHT_SEMANTIC if semantic_available else 0.0
        skill_weight = WEIGHT_SKILLS + (WEIGHT_SEMANTIC if not semantic_available else 0.0)
        raw = (
            skill_result.score * skill_weight
            + exp_result.score * WEIGHT_EXPERIENCE
            + semantic_score * semantic_weight
            + edu_result.score * WEIGHT_EDUCATION
            + sen_result.score * WEIGHT_SENIORITY
        )

        # Apply quality bonus (1.0 to 1.15) — rewards strong resumes, never penalizes
        raw_boosted = raw * quality_bonus
        overall = max(0, min(100, round(raw_boosted * 100)))

        # Confidence based on data availability among active factors. Semantic is
        # only counted when a real similarity value is supplied.
        factors_expected = 4 + (1 if semantic_available else 0)
        high_threshold = max(3, factors_expected - 1)
        if factors_available >= high_threshold:
            confidence = "high"
        elif factors_available >= 2:
            confidence = "medium"
        else:
            confidence = "low"

        return MatchScore(
            overall=overall,
            skills=skill_result,
            experience=exp_result,
            education=edu_result,
            seniority=sen_result,
            semantic=round(semantic_score, 3),
            semantic_available=semantic_available,
            confidence=confidence,
            factors_available=factors_available,
            factors_expected=factors_expected,
        )

    # ─── Skills ──────────────────────────────────────────────────────────

    def _score_skills(
        self,
        resume_text: str,
        jd_text: str,
        resume_skills_raw: list[str] | None,
        jd_skills_raw: list[str] | None,
    ) -> SkillScore:
        """Score based on canonical skill overlap."""
        r_skills_raw = resume_skills_raw or extract_skills_from_text(resume_text)
        j_skills_raw = jd_skills_raw or extract_skills_from_text(jd_text)

        r_skills = resolve_skills(r_skills_raw)
        j_skills = resolve_skills(j_skills_raw)

        if not j_skills:
            # No tech skills found in JD. If the resume has many tech skills,
            # this is likely a non-tech role — penalize rather than stay neutral.
            if len(r_skills) >= 5:
                return SkillScore(
                    score=0.2,  # likely a domain mismatch
                    available=True,
                    matched=[], missing=[],
                    resume_skills=sorted(r_skills), jd_skills=[],
                )
            return SkillScore(
                score=NEUTRAL_SCORE,
                available=False,
                matched=[], missing=[],
                resume_skills=sorted(r_skills), jd_skills=[],
            )

        matched = sorted(r_skills & j_skills)
        missing = sorted(j_skills - r_skills)

        score = len(matched) / len(j_skills)

        return SkillScore(
            score=round(min(1.0, score), 3),
            available=True,
            matched=matched,
            missing=missing,
            resume_skills=sorted(r_skills),
            jd_skills=sorted(j_skills),
        )

    # ─── Experience Years ────────────────────────────────────────────────

    def _score_experience(self, resume_text: str, jd_text: str) -> ExperienceScore:
        """Score based on years of experience vs JD requirement."""
        jd_min_years = self._extract_jd_years(jd_text)
        resume_years = self._extract_resume_years(resume_text)

        if jd_min_years is None:
            return ExperienceScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_years=resume_years,
                jd_min_years=None,
                detail="JD doesn't specify years required",
            )

        if resume_years is None:
            return ExperienceScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_years=None,
                jd_min_years=jd_min_years,
                detail="Could not determine experience from resume",
            )

        # Scoring logic:
        # - At or above requirement: 1.0
        # - 1 year below: 0.8 (close enough — still a strong candidate)
        # - 2 years below: 0.5
        # - 3+ years below: 0.2
        # - Way over (2x required): slight penalty (0.85) for overqualification
        diff = resume_years - jd_min_years

        if diff >= 0 and resume_years <= jd_min_years * 2:
            score = 1.0
            detail = f"Candidate has {resume_years:.0f} years; job asks for {jd_min_years}+"
        elif diff >= 0:
            score = 0.85
            detail = f"Candidate has {resume_years:.0f} years; may be overqualified for {jd_min_years}+ years"
        elif diff >= -1:
            score = 0.8
            detail = f"Candidate has {resume_years:.0f} years; job asks for {jd_min_years}+; close match"
        elif diff >= -2:
            score = 0.5
            detail = f"Candidate has {resume_years:.0f} years; job asks for {jd_min_years}+; stretch role"
        else:
            score = 0.2
            detail = f"Candidate has {resume_years:.0f} years; job asks for {jd_min_years}+; significant gap"

        return ExperienceScore(
            score=round(score, 3),
            available=True,
            resume_years=round(resume_years, 1),
            jd_min_years=jd_min_years,
            detail=detail,
        )

    def _extract_jd_years(self, jd_text: str) -> int | None:
        """Extract minimum years of experience required from JD."""
        all_years = []
        for pattern in _YEARS_EXPERIENCE_PATTERNS:
            for m in pattern.finditer(jd_text):
                try:
                    val = int(m.group(1))
                    if 0 < val <= 30:  # sanity check
                        all_years.append(val)
                except (ValueError, IndexError):
                    continue
        return min(all_years) if all_years else None

    def _extract_resume_years(self, resume_text: str) -> float | None:
        """Estimate total years of experience from resume date ranges.

        Parses "Jan 2020 - Present", "2018 - 2021" etc. from the experience section.
        Sums the durations, handling overlaps conservatively (takes the larger).
        """
        current_year = datetime.now().year
        ranges: list[tuple[int, int]] = []

        for m in _DATE_RANGE_PATTERN.finditer(resume_text):
            start_year = int(m.group(1))
            if m.group(2):
                end_year = int(m.group(2))
            elif m.group(3):  # "present" / "current"
                end_year = current_year
            else:
                continue

            if 1980 <= start_year <= current_year and start_year <= end_year <= current_year + 1:
                ranges.append((start_year, end_year))

        if not ranges:
            return None

        # Merge overlapping ranges
        ranges.sort()
        merged: list[tuple[int, int]] = [ranges[0]]
        for start, end in ranges[1:]:
            if start <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(merged[-1][1], end))
            else:
                merged.append((start, end))

        total = sum(end - start for start, end in merged)
        return max(0.5, float(total))  # at least 0.5 if any range found

    # ─── Education ───────────────────────────────────────────────────────

    def _score_education(self, resume_text: str, jd_text: str) -> EducationScore:
        """Score based on education level match."""
        jd_level = self._extract_education_level(jd_text)
        resume_level = self._extract_education_level(resume_text)

        if jd_level is None:
            return EducationScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_level=resume_level,
                jd_required_level=None,
                detail="JD doesn't specify education requirement",
            )

        if resume_level is None:
            return EducationScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_level=None,
                jd_required_level=jd_level,
                detail="Could not determine education from resume",
            )

        resume_rank = EDUCATION_LEVELS.get(resume_level, 0)
        jd_rank = EDUCATION_LEVELS.get(jd_level, 0)

        if resume_rank >= jd_rank:
            score = 1.0
            detail = f"Candidate {resume_level} education meets/exceeds the {jd_level} requirement"
        elif resume_rank == jd_rank - 1:
            score = 0.6
            detail = f"Candidate {resume_level} education is one level below the {jd_level} requirement"
        else:
            score = 0.3
            detail = f"Candidate {resume_level} education is below the {jd_level} requirement"

        return EducationScore(
            score=round(score, 3),
            available=True,
            resume_level=resume_level,
            jd_required_level=jd_level,
            detail=detail,
        )

    def _extract_education_level(self, text: str) -> str | None:
        """Extract the highest education level mentioned in text."""
        highest: str | None = None
        highest_rank = 0

        for pattern, level in _DEGREE_PATTERNS:
            if pattern.search(text):
                rank = EDUCATION_LEVELS.get(level, 0)
                if rank > highest_rank:
                    highest = level
                    highest_rank = rank

        return highest

    # ─── Seniority ───────────────────────────────────────────────────────

    def _score_seniority(
        self,
        resume_text: str,
        jd_text: str,
        resume_level: str | None = None,
        jd_level: str | None = None,
    ) -> SeniorityScore:
        """Score based on seniority level alignment."""
        if jd_level is None:
            jd_level = self._detect_seniority(jd_text)
        if resume_level is None:
            resume_level = self._detect_seniority(resume_text)

        if jd_level is None:
            return SeniorityScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_level=resume_level,
                jd_level=None,
                detail="JD doesn't specify seniority level",
            )

        if resume_level is None:
            return SeniorityScore(
                score=NEUTRAL_SCORE,
                available=False,
                resume_level=None,
                jd_level=jd_level,
                detail="Could not determine seniority from resume",
            )

        r_rank = SENIORITY_LEVELS.get(resume_level, 0)
        j_rank = SENIORITY_LEVELS.get(jd_level, 0)
        diff = r_rank - j_rank

        if diff == 0:
            score = 1.0
            detail = f"Seniority match: both {jd_level}"
        elif diff == 1:
            score = 0.85
            detail = f"Candidate is {resume_level}; job is {jd_level}; slightly senior"
        elif diff == -1:
            score = 0.7
            detail = f"Candidate is {resume_level}; job is {jd_level}; stretch role"
        elif diff > 1:
            score = 0.6
            detail = f"Candidate is {resume_level}; job is {jd_level}; may be overqualified"
        else:
            score = 0.3
            detail = f"Candidate is {resume_level}; job is {jd_level}; significant level gap"

        return SeniorityScore(
            score=round(score, 3),
            available=True,
            resume_level=resume_level,
            jd_level=jd_level,
            detail=detail,
        )

    def _detect_seniority(self, text: str) -> str | None:
        """Detect seniority level from text (title or description)."""
        text_lower = text.lower()
        # Check from highest to lowest to catch "Senior Principal" as lead, not senior
        if re.search(r'\b(?:director|vp|vice\s+president|executive|head\s+of)\b', text_lower):
            return "executive"
        if re.search(r'\b(?:lead|principal|staff|architect)\b', text_lower):
            return "lead"
        if re.search(r'\b(?:senior|sr\.?)\b', text_lower):
            return "senior"
        if re.search(r'\b(?:junior|jr\.?|entry[- ]?level|intern|new\s+grad)\b', text_lower):
            return "entry"
        # Default to mid if no clear signal — the most common level
        return None

    # ─── Resume Quality Bonus ────────────────────────────────────────────

    def _compute_quality_bonus(self, resume_text: str, matched_skills: list[str]) -> float:
        """Compute a bonus multiplier (1.0 to 1.15) for resumes that demonstrate skills in context.

        Rewards:
          - Matched skills appearing in experience bullets (not just skills section)
          - Bullets with measurable achievements (numbers, %, $)
          - Structured resume (multiple sections)

        Never returns below 1.0 — sparse resumes keep their raw score.
        """
        if not matched_skills:
            return 1.0

        lines = resume_text.split("\n")
        bullets = [
            line.strip() for line in lines
            if re.match(r'^\s*[•\-\*▪◦]\s+', line.strip()) or re.match(r'^\s*\d+[.)]\s+', line.strip())
        ]

        if not bullets:
            return 1.0

        # Count how many matched skills appear in experience bullets (not just skills list)
        skills_in_context = 0
        skills_with_metrics = 0
        matched_lower = {s.lower() for s in matched_skills}

        for bullet in bullets:
            bullet_lower = bullet.lower()
            has_skill = any(skill in bullet_lower for skill in matched_lower)
            has_metric = bool(re.search(r'\d+%|\$[\d,]+|\d+x|\d+\+?\s*(?:users?|transactions?|requests?)', bullet_lower))

            if has_skill:
                skills_in_context += 1
                if has_metric:
                    skills_with_metrics += 1

        # Calculate bonus
        # Up to +5% for skills demonstrated in bullets
        context_ratio = min(1.0, skills_in_context / max(len(matched_skills), 1))
        context_bonus = context_ratio * 0.05

        # Up to +5% for skills in bullets WITH metrics
        metric_ratio = min(1.0, skills_with_metrics / max(skills_in_context, 1)) if skills_in_context > 0 else 0
        metric_bonus = metric_ratio * 0.05

        # Up to +5% for resume structure (has multiple proper sections)
        section_count = sum(
            1 for pattern_name, pattern in SECTION_PATTERNS
            if any(pattern.match(line.strip()) for line in lines)
        )
        structure_bonus = min(0.05, section_count * 0.0125)  # 4+ sections = full 5%

        total_bonus = 1.0 + context_bonus + metric_bonus + structure_bonus
        return min(1.15, total_bonus)
