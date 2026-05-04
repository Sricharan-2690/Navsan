"""Agent 1: JD match scoring.

Owns local Stage 1 screening and the Stage 2 Agent 1 JD-match node. This file
keeps the historical ``run_jd_matcher`` entry point for LangGraph while using
the local resume/JD analyzers and multi-factor scorer underneath.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Dict

from ..stage1.jd_analyzer import JDAnalyzer
from ..stage1.match_scorer import JobMatchScorer
from ..stage1.nlp import extract_skills_from_text
from ..stage1.resume_analyzer import ResumeAnalyzer

logger = logging.getLogger(__name__)


def score_stage1(
    *,
    resume_text: str,
    job_description: str,
    job_title: str | None = None,
    match_threshold: int | None = None,
    additional_candidate_skills: list[str] | None = None,
) -> Dict[str, Any]:
    """Score one resume against one job description without LLM calls."""
    started = time.time()

    resume = ResumeAnalyzer().analyze(resume_text)
    jd = JDAnalyzer().analyze(job_description)

    candidate_skills = sorted(set(resume.skills + (additional_candidate_skills or [])))
    match = JobMatchScorer().score(
        resume_text,
        job_description,
        job_title=job_title,
        resume_skills=candidate_skills,
        jd_skills=jd.required_skills or jd.all_skills,
        jd_experience_level=jd.experience_level,
    )

    threshold = match_threshold if match_threshold is not None else 60
    outcome = "proceed" if match.overall >= threshold else "reject"
    description = _build_description(match, jd, threshold)

    return {
        "score": match.overall,
        "description": description,
        "outcome": outcome,
        "diagnostics": {
            "gate_decision": outcome,
            "gate_reason": description,
            "risk_score": 0,
            "matched_skills": match.skills.matched,
            "missing_skills": match.skills.missing,
            "resume_skills": match.skills.resume_skills,
            "transcript_skills": sorted(set(additional_candidate_skills or [])),
            "jd_skills": match.skills.jd_skills,
            "preferred_skills": jd.preferred_skills,
            "factor_scores": {
                "skills": match.skills.score,
                "experience": match.experience.score,
                "education": match.education.score,
                "seniority": match.seniority.score,
                "semantic": match.semantic,
            },
            "factor_availability": {
                "skills": match.skills.available,
                "experience": match.experience.available,
                "education": match.education.available,
                "seniority": match.seniority.available,
                "semantic": match.semantic_available,
            },
            "factor_details": {
                "skills": match.skills.to_dict(),
                "experience": match.experience.to_dict(),
                "education": match.education.to_dict(),
                "seniority": match.seniority.to_dict(),
            },
            "confidence": match.confidence,
            "factors_available": match.factors_available,
            "factors_expected": match.factors_expected,
            "resume_quality": {
                "has_contact_info": resume.has_contact_info,
                "has_summary": resume.has_summary,
                "bullet_count": resume.bullet_count,
                "bullets_with_metrics": resume.bullets_with_metrics,
                "word_count": resume.word_count,
                "sections": sorted(resume.sections.keys()),
            },
            "jd_quality": {
                "description_quality": jd.description_quality,
                "has_structured_sections": jd.has_structured_sections,
                "experience_level": jd.experience_level,
                "min_years": jd.min_years,
            },
            "processing_time_ms": int((time.time() - started) * 1000),
        },
    }


async def run_jd_matcher(state: Dict[str, Any]) -> Dict[str, Any]:
    """Run local resume/JD matching with the shared Stage 1 scorer.

    The LangGraph orchestrator expects the historical ``jd_match_result`` shape,
    so this maps the richer Stage 1 diagnostics back to those stable keys.
    """
    t0 = time.monotonic()
    logger.info("run_jd_matcher: starting")

    resume_text = state.get("resume_text", "") or ""
    transcript_text = state.get("transcript_text", "") or ""
    jd_text = state.get("job_description", "") or ""

    if not jd_text:
        logger.warning("run_jd_matcher: no job_description in state - returning zero match")
        return {
            "jd_match_result": {
                "match_score": 0.0,
                "resume_sim": 0.0,
                "transcript_sim": 0.0,
                "skill_coverage": 0.0,
                "matched_skills": [],
                "missing_skills": [],
                "required_skills": [],
                "optional_skills": [],
                "matched_required": [],
                "matched_optional": [],
                "missing_required": [],
                "candidate_skills": [],
                "confidence": 0.0,
                "error": "no_jd_provided",
            },
            "jd_matcher_time_ms": 0,
        }

    transcript_skills = extract_skills_from_text(transcript_text) if transcript_text.strip() else []

    stage1_result = score_stage1(
        resume_text=resume_text,
        job_description=jd_text,
        job_title=state.get("job_title"),
        match_threshold=state.get("match_threshold"),
        additional_candidate_skills=transcript_skills,
    )
    diagnostics = stage1_result["diagnostics"]
    factor_scores = diagnostics.get("factor_scores") or {}

    required_skills = diagnostics.get("jd_skills") or []
    optional_skills = diagnostics.get("preferred_skills") or []
    matched = diagnostics.get("matched_skills") or []
    missing = diagnostics.get("missing_skills") or []
    candidate_skills = diagnostics.get("resume_skills") or []
    skill_coverage = float(factor_scores.get("skills") or 0.0)
    semantic = float(factor_scores.get("semantic") or 0.0)
    confidence_label = diagnostics.get("confidence")
    confidence = _confidence_to_number(confidence_label)

    result: Dict[str, Any] = {
        "match_score": round(stage1_result["score"] / 100, 4),
        "resume_sim": round(semantic, 4),
        "transcript_sim": round(semantic if transcript_text.strip() else 0.0, 4),
        "skill_coverage": round(skill_coverage, 4),
        "matched_skills": matched,
        "missing_skills": missing,
        "required_skills": required_skills,
        "optional_skills": optional_skills,
        "matched_required": matched,
        "matched_optional": [skill for skill in optional_skills if skill in candidate_skills],
        "missing_required": missing,
        "candidate_skills": candidate_skills,
        "confidence": confidence,
        "confidence_label": confidence_label,
        "factor_scores": factor_scores,
        "factor_details": diagnostics.get("factor_details") or {},
        "resume_quality": diagnostics.get("resume_quality") or {},
        "jd_quality": diagnostics.get("jd_quality") or {},
        "description": stage1_result["description"],
    }

    elapsed_ms = max(1, int((time.monotonic() - t0) * 1000))
    logger.info(
        "run_jd_matcher: score=%s, required matched=%s/%s, elapsed=%sms",
        result["match_score"],
        len(matched),
        len(required_skills),
        elapsed_ms,
    )

    return {
        "jd_match_result": result,
        "jd_matcher_time_ms": elapsed_ms,
    }


def _confidence_to_number(confidence: str | None) -> float:
    if confidence == "high":
        return 0.9
    if confidence == "medium":
        return 0.7
    if confidence == "low":
        return 0.45
    return 0.5


def _build_description(match, jd, threshold: int) -> str:
    matched = match.skills.matched
    missing = match.skills.missing

    parts: list[str] = [
        f"Stage 1 score {match.overall}% against threshold {threshold}%."
    ]

    if matched:
        parts.append(
            f"Matched {len(matched)} required skill(s): {', '.join(matched[:6])}."
        )
    elif jd.required_skills or jd.all_skills:
        parts.append("No required technical skills were confidently matched.")

    if missing:
        parts.append(f"Missing: {', '.join(missing[:6])}.")

    if match.experience.detail:
        parts.append(match.experience.detail + ".")

    if match.confidence != "high":
        parts.append(
            f"Confidence is {match.confidence} because only "
            f"{match.factors_available} scoring factors had strong signal."
        )

    return " ".join(parts)
