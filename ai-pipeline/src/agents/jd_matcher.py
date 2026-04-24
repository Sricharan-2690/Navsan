"""
Agent 1: JD Match Scoring
Tier 1 agent - runs locally, no LLM cost.

Responsibilities:
- Semantic similarity (resume + transcript vs JD)
- Skill extraction and matching
- Required vs optional skill breakdown
- Match score calculation (70% semantic, 30% skill coverage)

Migrated from: nodes_local.py::run_jd_matcher
"""

from __future__ import annotations

import logging
import re
import time
from typing import Any, Dict, List, Tuple, Optional

logger = logging.getLogger(__name__)


# ══════════════════════════════════════════════════════════════════════════════
# LAZY MODEL LOADING
# sentence-transformers and spaCy are heavy; load once on first call.
# ══════════════════════════════════════════════════════════════════════════════

_sbert_model = None
_nlp = None


def _get_sbert():
    global _sbert_model
    if _sbert_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            _sbert_model = SentenceTransformer("all-MiniLM-L6-v2")
            logger.info("Loaded SBERT model: all-MiniLM-L6-v2")
        except ImportError:
            logger.warning("sentence-transformers not installed — JD Matcher will use TF-IDF fallback")
            _sbert_model = "tfidf_fallback"
    return _sbert_model


def _get_nlp():
    global _nlp
    if _nlp is None:
        try:
            import spacy
            try:
                _nlp = spacy.load("en_core_web_sm")
            except OSError:
                logger.warning("spaCy model en_core_web_sm not found — run: python -m spacy download en_core_web_sm")
                _nlp = "unavailable"
        except ImportError:
            logger.warning("spaCy not installed — using regex-only mode")
            _nlp = "unavailable"
    return _nlp


# ══════════════════════════════════════════════════════════════════════════════
# SKILL EXTRACTION
# ══════════════════════════════════════════════════════════════════════════════

# Curated skill lexicon — technology terms that spaCy NER misses.
_SKILL_LEXICON: set[str] = {
    # Languages
    "python", "java", "javascript", "typescript", "go", "golang", "rust", "c++",
    "c#", "ruby", "scala", "kotlin", "swift", "r", "matlab", "sql", "bash", "shell",
    # Frameworks / libraries
    "react", "angular", "vue", "node.js", "nodejs", "fastapi", "flask", "django",
    "spring", "express", "nextjs", "next.js", "langchain", "langgraph", "pytorch",
    "tensorflow", "keras", "scikit-learn", "sklearn", "hugging face", "transformers",
    "pandas", "numpy", "spark", "dask", "ray",
    # Infrastructure
    "aws", "gcp", "azure", "docker", "kubernetes", "k8s", "terraform", "ansible",
    "github actions", "gitlab ci", "jenkins", "airflow", "kafka", "rabbitmq",
    "redis", "elasticsearch", "postgres", "postgresql", "mysql", "mongodb",
    "dynamodb", "snowflake", "databricks", "dbt",
    # ML / AI
    "llm", "rag", "fine-tuning", "embeddings", "vector database", "pinecone",
    "weaviate", "chromadb", "mlflow", "wandb", "sagemaker", "vertex ai",
    "object detection", "nlp", "computer vision", "reinforcement learning",
    "machine learning", "deep learning", "neural network",
    # Practices
    "ci/cd", "agile", "scrum", "microservices", "rest api", "graphql", "grpc",
    "tdd", "bdd", "devops", "mlops", "data engineering", "system design",
}

# Regex for explicit skill-like patterns in JD text
_SKILL_PATTERN = re.compile(
    r"\b("
    + "|".join(re.escape(s) for s in sorted(_SKILL_LEXICON, key=len, reverse=True))
    + r")\b",
    re.IGNORECASE,
)

# JD requirement signal phrases
_REQUIREMENT_SIGNALS = re.compile(
    r"(required|must have|you will|we need|looking for|experience with|"
    r"proficiency in|knowledge of|familiar with|background in|"
    r"minimum \d+ years|at least \d+ years)",
    re.IGNORECASE,
)


def _extract_skills_from_text(text: str) -> List[str]:
    """
    Extract normalized skill tokens from free text using FastMatcher + NER.
    Returns lowercase deduplicated list.
    """
    from ..utils.fast_matcher import FastMatcher
    
    found: set[str] = set()

    # FastMatcher pass (single regex scan)
    for m in _SKILL_PATTERN.finditer(text):
        skill = m.group(0).lower()
        skill = skill.replace("•", "").replace("·", "").strip()
        if skill:
            found.add(skill)

    # spaCy NER pass
    nlp = _get_nlp()
    if nlp not in (None, "unavailable"):
        doc = nlp(text[:5000])
        for ent in doc.ents:
            if ent.label_ in ("PRODUCT", "ORG", "WORK_OF_ART"):
                token = ent.text.strip().lower()
                token = token.replace("•", "").replace("·", "").strip()
                if 2 < len(token) < 40 and not token.isdigit() and token:
                    found.add(token)

    return sorted(found)


def _extract_jd_requirements(jd_text: str) -> Tuple[List[str], List[str]]:
    """
    Extract required and optional skills from JD.
    
    Returns:
        (required_skills, optional_skills)
    """
    lines = jd_text.splitlines()
    required_lines = []
    optional_lines = []
    current_section = "required"
    
    required_markers = re.compile(r"(?i)^(required|must\s+have|essential|mandatory|qualifications)[\s:]*$")
    optional_markers = re.compile(r"(?i)^(nice\s+to\s+have|preferred|optional|bonus|plus)[\s:]*$")
    
    for line in lines:
        line_stripped = line.strip()
        if not line_stripped:
            continue
        
        if required_markers.match(line_stripped):
            current_section = "required"
            continue
        elif optional_markers.match(line_stripped):
            current_section = "optional"
            continue
        
        line_clean = line_stripped.replace("•", "").replace("·", "").strip()
        
        if _REQUIREMENT_SIGNALS.search(line_clean) or line_clean.startswith(("-", "*")):
            for part in re.split(r",|\n", line_clean):
                part = part.strip()
                if part:
                    if current_section == "required":
                        required_lines.append(part)
                    else:
                        optional_lines.append(part)
    
    required_text = " ".join(required_lines) if required_lines else ""
    optional_text = " ".join(optional_lines) if optional_lines else ""
    
    if not required_lines and not optional_lines:
        all_skills = _extract_skills_from_text(jd_text)
        return (all_skills, [])
    
    required_skills = _extract_skills_from_text(required_text) if required_text else []
    optional_skills = _extract_skills_from_text(optional_text) if optional_text else []
    
    return (required_skills, optional_skills)


# ══════════════════════════════════════════════════════════════════════════════
# SEMANTIC SIMILARITY
# ══════════════════════════════════════════════════════════════════════════════

def _cosine_similarity(a, b) -> float:
    """Compute cosine similarity between two numpy vectors."""
    import numpy as np
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))


def _tfidf_fallback_similarity(text_a: str, text_b: str) -> float:
    """TF-IDF cosine similarity when sentence-transformers is unavailable."""
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity as sk_cosine
        vec = TfidfVectorizer(stop_words="english", max_features=5000)
        mat = vec.fit_transform([text_a, text_b])
        return float(sk_cosine(mat[0], mat[1])[0][0])
    except Exception as e:
        logger.warning(f"TF-IDF fallback failed: {e}")
        return 0.5


def _compute_semantic_similarity(
    resume_text: str,
    transcript_text: str,
    jd_text: str,
) -> Tuple[float, float, float]:
    """
    Returns (resume_sim, transcript_sim, combined_sim).
    Combined is weighted: resume 60%, transcript 40%.
    """
    model = _get_sbert()

    if model == "tfidf_fallback" or model is None:
        resume_sim = _tfidf_fallback_similarity(resume_text, jd_text)
        transcript_sim = _tfidf_fallback_similarity(transcript_text, jd_text)
    else:
        embeddings = model.encode(
            [resume_text[:2048], transcript_text[:2048], jd_text[:2048]],
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        resume_sim = _cosine_similarity(embeddings[0], embeddings[2])
        transcript_sim = _cosine_similarity(embeddings[1], embeddings[2])

    combined = (resume_sim * 0.60) + (transcript_sim * 0.40)
    return resume_sim, transcript_sim, combined


# ══════════════════════════════════════════════════════════════════════════════
# SKILL GAP ANALYSIS
# ══════════════════════════════════════════════════════════════════════════════

def _match_skills(
    candidate_skills: List[str],
    required_skills: List[str],
) -> Tuple[List[str], List[str], float]:
    """
    Returns (matched, missing, coverage_ratio).
    Uses exact match first, then substring containment as fuzzy fallback.
    """
    candidate_set = set(candidate_skills)
    matched, missing = [], []

    for req in required_skills:
        req_lower = req.lower()
        if req_lower in candidate_set:
            matched.append(req)
            continue
        found = False
        for cand in candidate_set:
            if req_lower in cand or cand in req_lower:
                matched.append(req)
                found = True
                break
        if not found:
            missing.append(req)

    coverage = len(matched) / max(len(required_skills), 1)
    return matched, missing, coverage


# ══════════════════════════════════════════════════════════════════════════════
# MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

async def run_jd_matcher(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Agent 1: JD Match Scoring
    
    Reads from state:
        - resume_text: str
        - transcript_text: str
        - job_description: str
    
    Returns:
        - jd_match_result: Dict with match_score, matched_skills, missing_skills, etc.
        - jd_matcher_time_ms: int (execution time)
    
    Output schema:
        match_score        float  0-1   weighted semantic similarity
        resume_sim         float  0-1   resume vs JD similarity
        transcript_sim     float  0-1   transcript vs JD similarity
        skill_coverage     float  0-1   fraction of required skills found
        matched_skills     list[str]
        missing_skills     list[str]
        required_skills    list[str]
        optional_skills    list[str]
        matched_required   list[str]
        matched_optional   list[str]
        missing_required   list[str]
        candidate_skills   list[str]
        confidence         float  0-1
    """
    t0 = time.monotonic()
    logger.info("run_jd_matcher: starting")

    resume_text = state.get("resume_text", "")
    transcript_text = state.get("transcript_text", "")
    jd_text = state.get("job_description", "")

    if not jd_text:
        logger.warning("run_jd_matcher: no job_description in state — returning zero match")
        return {
            "jd_match_result": {
                "match_score": 0.0, "resume_sim": 0.0, "transcript_sim": 0.0,
                "skill_coverage": 0.0, "matched_skills": [], "missing_skills": [],
                "required_skills": [], "candidate_skills": [], "confidence": 0.0,
                "error": "no_jd_provided",
            },
            "jd_matcher_time_ms": 0,
        }

    # Step 1: Semantic similarity
    resume_sim, transcript_sim, combined_sim = _compute_semantic_similarity(
        resume_text, transcript_text, jd_text
    )

    # Step 2: Skill extraction (required + optional)
    required_skills, optional_skills = _extract_jd_requirements(jd_text)
    all_jd_skills = sorted(set(required_skills) | set(optional_skills))
    
    candidate_resume_skills = _extract_skills_from_text(resume_text)
    candidate_transcript_skills = _extract_skills_from_text(transcript_text)
    candidate_skills = sorted(set(candidate_resume_skills) | set(candidate_transcript_skills))

    # Step 3: Skill gap (match against ALL JD skills)
    matched, missing, coverage = _match_skills(candidate_skills, all_jd_skills)
    
    # Separate required vs optional matches
    matched_required = [s for s in matched if s in required_skills]
    matched_optional = [s for s in matched if s in optional_skills]
    missing_required = [s for s in missing if s in required_skills]

    # Step 4: Composite match score (70% semantic, 30% skill coverage)
    match_score = (combined_sim * 0.70) + (coverage * 0.30)

    # Confidence: lower when few required skills found
    confidence = min(1.0, len(all_jd_skills) / 5) * 0.4 + 0.6 if all_jd_skills else 0.5

    elapsed_ms = int((time.monotonic() - t0) * 1000)

    result: Dict[str, Any] = {
        "match_score": round(match_score, 4),
        "resume_sim": round(resume_sim, 4),
        "transcript_sim": round(transcript_sim, 4),
        "skill_coverage": round(coverage, 4),
        "matched_skills": matched,
        "missing_skills": missing,
        "required_skills": required_skills,
        "optional_skills": optional_skills,
        "matched_required": matched_required,
        "matched_optional": matched_optional,
        "missing_required": missing_required,
        "candidate_skills": candidate_skills,
        "confidence": round(confidence, 4),
    }

    logger.info(
        f"run_jd_matcher: score={match_score:.3f}, "
        f"required matched={len(matched_required)}/{len(required_skills)}, "
        f"optional matched={len(matched_optional)}/{len(optional_skills)}, "
        f"elapsed={elapsed_ms}ms"
    )

    return {
        "jd_match_result": result,
        "jd_matcher_time_ms": elapsed_ms,
    }
