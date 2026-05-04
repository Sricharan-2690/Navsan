from src.agents.jd_matcher import score_stage1
from src.agents.jd_matcher import run_jd_matcher
from src.stage1.match_scorer import JobMatchScorer


def test_stage1_scores_strong_candidate_above_threshold():
    resume = """
    Senior AI Engineer
    Experience
    Senior Engineer 2020 - Present
    - Built Python FastAPI services with PostgreSQL, Redis, Docker and Kubernetes.
    - Improved model serving latency by 35% for 100k users.
    Skills
    Python, FastAPI, PostgreSQL, Redis, Docker, Kubernetes, Azure, React
    Education
    B.Tech Computer Science
    """
    jd = """
    Senior AI and ML Engineer
    Requirements:
    - 5+ years experience
    - Python, FastAPI, PostgreSQL, Redis, Docker, Kubernetes
    Preferred:
    - Azure, React
    """

    result = score_stage1(
        resume_text=resume,
        job_description=jd,
        job_title="Senior AI and ML Engineer",
        match_threshold=75,
    )

    assert result["score"] >= 75
    assert result["outcome"] == "proceed"
    assert "Python" in result["diagnostics"]["matched_skills"]
    assert result["diagnostics"]["missing_skills"] == []


def test_stage1_reports_missing_skills_for_weak_candidate():
    resume = """
    Customer Support Associate
    Experience
    Associate 2022 - Present
    - Handled customer tickets and coordinated onboarding documents.
    Skills
    Excel, Slack, Customer Service
    """
    jd = """
    Backend Platform Engineer
    Requirements:
    - 5+ years experience
    - Python, FastAPI, PostgreSQL, Redis, Docker, Kubernetes
    """

    result = score_stage1(
        resume_text=resume,
        job_description=jd,
        job_title="Backend Platform Engineer",
        match_threshold=75,
    )

    assert result["score"] < 75
    assert result["outcome"] == "reject"
    assert "Python" in result["diagnostics"]["missing_skills"]
    assert "Kubernetes" in result["diagnostics"]["missing_skills"]


def test_stage1_semantic_factor_is_unavailable_without_embeddings():
    result = score_stage1(
        resume_text="""
        Experience
        - Built Python FastAPI services with PostgreSQL.
        Skills
        Python, FastAPI, PostgreSQL
        """,
        job_description="""
        Requirements:
        - Python
        - FastAPI
        - PostgreSQL
        """,
        job_title="Backend Engineer",
    )

    assert result["diagnostics"]["factor_scores"]["semantic"] == 0.0
    assert result["diagnostics"]["factor_availability"]["semantic"] is False


def test_half_skill_coverage_still_counts_as_available_signal():
    result = score_stage1(
        resume_text="Skills\nPython",
        job_description="Requirements:\n- Python\n- Kubernetes",
        job_title="Platform Engineer",
    )

    assert result["diagnostics"]["factor_scores"]["skills"] == 0.5
    assert result["diagnostics"]["factor_availability"]["skills"] is True


def test_stage1_resolves_skill_aliases():
    result = score_stage1(
        resume_text="Skills\nPython, K8s, Postgres",
        job_description="Requirements:\n- Python\n- Kubernetes\n- PostgreSQL",
        job_title="Platform Engineer",
    )

    assert "Kubernetes" in result["diagnostics"]["matched_skills"]
    assert "PostgreSQL" in result["diagnostics"]["matched_skills"]
    assert result["diagnostics"]["missing_skills"] == []


def test_stage1_handles_html_laden_jd():
    result = score_stage1(
        resume_text="Experience\n- Built Python APIs with FastAPI and PostgreSQL.\nSkills\nPython, FastAPI, PostgreSQL",
        job_description="<h2>Requirements</h2><ul><li>Python</li><li>FastAPI</li><li>PostgreSQL</li></ul>",
        job_title="Backend Engineer",
    )

    assert {"Python", "FastAPI", "PostgreSQL"}.issubset(
        set(result["diagnostics"]["matched_skills"])
    )


def test_tech_heavy_resume_against_no_skill_jd_scores_domain_mismatch():
    match = JobMatchScorer().score(
        resume_text="Skills\nPython, FastAPI, PostgreSQL, Docker, Kubernetes, Redis",
        jd_text="Customer success role focused on onboarding, ticket triage, and account coordination.",
    )

    assert match.skills.available is True
    assert match.skills.score == 0.2


async def test_stage2_transcript_skills_do_not_change_resume_quality():
    state = {
        "resume_text": "Summary\nBackend engineer\nSkills\nPython",
        "transcript_text": "I have built Kubernetes and PostgreSQL services in production.",
        "job_description": "Requirements:\n- Python\n- Kubernetes\n- PostgreSQL",
        "job_title": "Backend Engineer",
    }

    result = await run_jd_matcher(state)
    jd_result = result["jd_match_result"]

    assert "Kubernetes" in jd_result["matched_skills"]
    assert "PostgreSQL" in jd_result["matched_skills"]
    assert jd_result["resume_quality"]["sections"] == ["skills", "summary"]
