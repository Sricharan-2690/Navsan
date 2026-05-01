"""
orchestrator.py
Full pipeline LangGraph StateGraph for Azure DevOps.

Flow:
    load_payload
        ↓
    run_jd_matcher  (Agent 1: Tier 1 — local NLP, no LLM)
        ↓
    run_risk_analyzer  (Agent 4: Tier 1 — local NLP, no LLM)
        ↓
    [gate_check]  skip_llm → build_gate_reject_payload → persist_to_db → END
        
        run_llm
        ↓
    preprocess
        ↓
    [Parallel Execution - LLM API]
         run_consistency_checker (Agent 2: Consistency)
         run_depth_analyzer (Agent 6: Depth)
         run_risk_analyzer_llm (Agent 4: Risk LLM)
         run_career_progression (Agent 5: Trajectory)
        ↓
    run_skills_assessor (Agent 3: Final Synthesis)
        ↓
    persist_to_db
        ↓
       END
"""

from __future__ import annotations

import asyncio
import logging
import os
import time
import re
from typing import Any, Dict, List, Optional

from langgraph.graph import StateGraph, END

# Updated imports for Azure structure
from ..models.agent_result import AgentState, AgentStatus, AgentError
from .jd_matcher import run_jd_matcher
from .risk_analyzer import run_risk_tier1, run_risk_llm_analysis, evaluate_gate
from .consistency_checker import run_consistency_checker
from .depth_analyzer import run_depth_analyzer
from .career_progression import run_career_progression
from .skills_assessor import run_skills_assessor
from ..config.settings import settings

logger = logging.getLogger(__name__)

# 
# LOAD PAYLOAD
# First node in the graph. Validates that required inputs are present.
# 

def load_payload(state: AgentState) -> dict:
    """
    Validates that resume_text, transcript_text are non-empty strings in state.
    Sets agent_a_status to FAILED if either is missing (graph routes to END).
    """
    resume_text = state.get("resume_text", "")
    transcript_text = state.get("transcript_text", "")
    stage = state.get("stage", 2)

    if not resume_text or not resume_text.strip():
        logger.error("load_payload: resume_text is empty")
        return {
            "agent_a_status": AgentStatus.FAILED,
            "pipeline_status": AgentStatus.FAILED,
            "errors": _record_error(
                state, "load_payload", "load_payload",
                "missing_input", "resume_text is empty or missing"
            ),
        }

    # Stage 1 has no audio yet — empty transcript is expected, not an error.
    if stage != 1 and (not transcript_text or not transcript_text.strip()):
        logger.error("load_payload: transcript_text is empty")
        return {
            "agent_a_status": AgentStatus.FAILED,
            "pipeline_status": AgentStatus.FAILED,
            "errors": _record_error(
                state, "load_payload", "load_payload",
                "missing_input", "transcript_text is empty or missing"
            ),
        }

    word_count = len(transcript_text.split())
    resume_word_count = len(resume_text.split())

    logger.info(
        f"load_payload: resume={resume_word_count}w, "
        f"transcript={word_count}w, "
        f"jd={'set' if state.get('job_description') else 'absent'}"
    )

    return {
        "agent_a_status": AgentStatus.OK,
        "pipeline_status": AgentStatus.OK,
        "errors": [],
        "timing": {},
        "retry_counts": {},
        "llm_metadata": {},
    }


# 
# PREPROCESS
# Extracts a parsed timeline from the resume for Agent 5 (Career Progression).
# 

def preprocess(state: AgentState) -> dict:
    """
    Extracts a parsed timeline from the resume for Agent 5.
    Also sets gate_decision for candidates that proceed to LLM.
    """
    timeline = _parse_resume_timeline(state.get("resume_text", ""))
    return {
        "timeline": timeline,
        "gate_decision": "run_llm",
    }


# 
# TIMELINE PARSER
# Extracts role segments from resume text using regex date patterns.
# Used by Agent 5's career trajectory analysis.
# 

_DATE_RANGE = re.compile(
    r"(?P<start>"
    r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}"
    r"|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}"
    r"|\d{4}"
    r")"
    r"\s*[-–—to]+\s*"
    r"(?P<end>"
    r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}"
    r"|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}"
    r"|Present|Current|Now"
    r"|\d{4}"
    r")",
    re.IGNORECASE,
)

_TITLE_PATTERNS = re.compile(
    r"^(?P<title>[A-Z][A-Za-z\s\-/]+(?:Engineer|Developer|Analyst|Manager|Lead|Architect|"
    r"Designer|Consultant|Scientist|Officer|Director|VP|Head of|Specialist|Associate|Senior|Junior|"
    r"Principal|Staff|Executive|President|Founder|CTO|CIO|CEO|COO)?)\s*[|@\-–]\s*"
    r"(?P<company>[A-Za-z0-9\s\.,&]+?)(?:\s*\(|\s*$)",
    re.MULTILINE,
)


def _parse_resume_timeline(resume_text: str) -> List[Dict[str, Any]]:
    """
    Heuristic parser: extract role segments from resume text.
    Returns list of {title, company, start, end, raw_line} dicts.
    Used to populate parsed_timeline for Agent 5.
    """
    segments = []
    lines = resume_text.splitlines()

    for i, line in enumerate(lines):
        line = line.strip()
        if not line:
            continue

        date_match = _DATE_RANGE.search(line)
        if not date_match:
            continue

        # Look backwards for a title/company line (within 3 lines)
        title, company = "", ""
        for j in range(max(0, i - 3), i + 1):
            tm = _TITLE_PATTERNS.match(lines[j].strip())
            if tm:
                title = tm.group("title").strip()
                company = tm.group("company").strip().rstrip(",")
                break

        segments.append({
            "title": title,
            "company": company,
            "start": date_match.group("start").strip(),
            "end": date_match.group("end").strip(),
            "raw_line": line,
        })

    logger.info(f"_parse_resume_timeline: found {len(segments)} role segments")
    return segments


def _format_timeline(timeline: List[Dict[str, Any]]) -> str:
    """
    Format parsed timeline into a readable string for Agent 5's prompt.
    """
    if not timeline:
        return "(no timeline could be extracted from resume)"

    lines = ["PARSED CAREER TIMELINE:"]
    for i, seg in enumerate(timeline, 1):
        entry = f"{i}. {seg['title']}" if seg["title"] else f"{i}. (unknown title)"
        if seg["company"]:
            entry += f" @ {seg['company']}"
        entry += f" [{seg['start']} – {seg['end']}]"
        lines.append(entry)

    return "\n".join(lines)


# 
# RUN PREPROCESSOR
# Prepares preprocessed_inputs for LLM agents
# 

def _extract_candidate_turns(transcript: str) -> str:
    """
    Extract only candidate responses from transcript.
    
    Args:
        transcript: Full transcript with interviewer and candidate turns
        
    Returns:
        Candidate turns only, one per line
    """
    if not transcript:
        return ""
    
    lines = transcript.split('\n')
    candidate_lines = []
    
    for line in lines:
        line = line.strip()
        if line.lower().startswith('candidate:'):
            # Remove "Candidate:" prefix
            candidate_lines.append(line[10:].strip())
    
    return '\n'.join(candidate_lines)


def _build_calibration_context(
    candidate_self_assessment: Dict[str, str],
    question_difficulty_map: Dict[str, Any]
) -> str:
    """
    Build calibration context string for Agent 6.
    
    Formats self-assessment data into a readable context that Agent 6 can use
    to populate claimed_level in each topic's calibration_assessment.
    
    Args:
        candidate_self_assessment: Dict mapping topic/skill to claimed level
        question_difficulty_map: Dict mapping questions to difficulty levels
        
    Returns:
        Formatted calibration context string
    """
    if not candidate_self_assessment:
        return "No self-assessment data available."
    
    lines = ["Candidate Self-Assessment:"]
    
    for topic, level in candidate_self_assessment.items():
        lines.append(f"  - {topic}: {level}")
    
    if question_difficulty_map:
        lines.append("\nQuestion Difficulty Levels:")
        for question, difficulty in question_difficulty_map.items():
            # Truncate long questions
            q_short = question[:60] + "..." if len(question) > 60 else question
            lines.append(f"  - {q_short}: {difficulty}")
    
    return "\n".join(lines)


async def run_preprocessor(state: AgentState) -> dict:
    """
    Prepare preprocessed_inputs dict for LLM agents.
    Includes formatted timeline for Agent 5 and calibration data for Agent 6.
    """
    timeline = state.get("timeline", [])
    formatted_timeline = _format_timeline(timeline)
    
    # Extract calibration data from candidate_self_assessment
    candidate_self_assessment = state.get("candidate_self_assessment", {})
    question_difficulty_map = state.get("question_difficulty_map", {})
    
    # Build calibration context for Agent 6
    calibration_context = _build_calibration_context(
        candidate_self_assessment,
        question_difficulty_map
    )
    
    # Extract candidate turns from transcript
    transcript_text = state.get("transcript_text", "")
    candidate_turns = _extract_candidate_turns(transcript_text)
    
    preprocessed_inputs = {
        "resume_text": state.get("resume_text", ""),
        "transcript_text": transcript_text,
        "job_description": state.get("job_description", ""),
        "timeline": timeline,
        "formatted_timeline": formatted_timeline,
        "candidate_turns": candidate_turns,
        "calibration_context": calibration_context,
        "candidate_self_assessment": candidate_self_assessment,
        "question_difficulty_map": question_difficulty_map,
    }
    
    logger.info(f"run_preprocessor: prepared preprocessed_inputs with {len(candidate_self_assessment)} calibration topics")
    
    return {
        "preprocessed_inputs": preprocessed_inputs
    }


# 
# GATE REJECT PAYLOAD BUILDER
# 

def build_gate_reject_payload(state: AgentState) -> dict:
    """
    Build payload for candidates rejected at gate.
    
    Creates a minimal rejection report so downstream systems can distinguish
    between gate rejects and pipeline failures.
    """
    jd_result = state.get("jd_match_result", {})
    risk_result = state.get("risk_result", {})
    
    match_score = jd_result.get("match_score", 0.0)
    risk_score = risk_result.get("risk_score", 0.0)
    missing_required = jd_result.get("missing_required", [])
    matched_required = jd_result.get("matched_required", [])
    required_skills = jd_result.get("required_skills", [])
    
    # Determine primary rejection reason
    if match_score < 0.30:
        reason = "insufficient_jd_match"
        reason_detail = f"Match score ({match_score:.2f}) below minimum threshold (0.30)"
    elif missing_required and len(missing_required) >= len(required_skills) * 0.5:
        reason = "missing_critical_skills"
        reason_detail = f"Missing {len(missing_required)} of {len(required_skills)} required skills"
    elif risk_score > 0.55:
        reason = "high_risk_profile"
        reason_detail = f"Risk score ({risk_score:.2f}) exceeds threshold (0.55)"
    else:
        reason = "gate_criteria_not_met"
        reason_detail = "Candidate did not meet initial screening criteria"
    
    logger.info(
        f"build_gate_reject_payload: candidate rejected at gate "
        f"(reason={reason}, match_score={match_score:.3f}, "
        f"risk_score={risk_score:.3f}, missing_skills={len(missing_required)})"
    )
    
    # Build minimal rejection report
    rejection_report = {
        "evaluation_summary": {
            "recommendation": "decline",
            "overall_score": 0.0,
            "role_fit": "poor_fit",
            "summary_statement": f"Candidate rejected at initial screening: {reason_detail}",
            "confidence": "high"
        },
        "gate_rejection": {
            "rejected_at_gate": True,
            "reason": reason,
            "reason_detail": reason_detail,
            "tier1_results": {
                "match_score": match_score,
                "risk_score": risk_score,
                "skill_coverage": jd_result.get("skill_coverage", 0.0),
                "matched_required": matched_required,
                "missing_required": missing_required,
                "required_skills": required_skills
            }
        },
        "score_breakdown": {
            "core_skills": {
                "score": 0.0,
                "weight": 0.30,
                "reasoning": f"Gate rejected: {reason}",
                "confidence": "high"
            },
            "experience_relevance": {
                "score": 0.0,
                "weight": 0.25,
                "reasoning": "Not evaluated (gate rejected)",
                "confidence": "n/a"
            },
            "domain_knowledge": {
                "score": 0.0,
                "weight": 0.20,
                "reasoning": "Not evaluated (gate rejected)",
                "confidence": "n/a"
            },
            "communication": {
                "score": 0.0,
                "weight": 0.15,
                "reasoning": "Not evaluated (gate rejected)",
                "confidence": "n/a"
            },
            "behavioral_fit": {
                "score": 0.0,
                "weight": 0.10,
                "reasoning": "Not evaluated (gate rejected)",
                "confidence": "n/a"
            },
            "calibration_adjustment": {
                "score": 0.0,
                "reasoning": "Not evaluated (gate rejected)"
            },
            "risk_penalty": {
                "score": 0.0,
                "reasoning": f"Tier 1 risk score: {risk_score:.3f}"
            },
            "low_signal_penalty": {
                "score": 0.0,
                "reasoning": "Not evaluated (gate rejected)"
            },
            "final_score": 0.0,
            "derivation_note": "Gate rejected - LLM agents not invoked"
        },
        "core_skill_analysis": [],
        "missing_skills": missing_required,
        "strengths": [],
        "interview_guidance": {
            "recommended_round": "none",
            "focus_areas": [],
            "suggested_questions": [],
            "risk_validation_questions": []
        },
        "final_decision": {
            "decision": "decline",
            "justification": {
                "strengths": [],
                "concerns": [reason_detail]
            },
            "hiring_manager_note": f"Candidate rejected at initial screening. {reason_detail}. Full evaluation not performed."
        },
        "signal_quality": {
            "overall_signal_strength": "tier1_only",
            "resume_completeness": "not_evaluated",
            "transcript_word_count": 0,
            "low_signal_flags": ["Gate rejected - LLM agents not invoked"]
        },
        "metadata": {
            "provider": "tier1_only",
            "model": "n/a",
            "latency_ms": 0,
            "token_estimate": 0,
            "retry_count": 0,
            "agents_used": ["jd_matcher", "risk_analyzer"],
            "tier1_gate_passed": False,
            "degraded_agents": []
        }
    }

    return {
        "final_report_json": rejection_report,
        "agent_3_output": rejection_report,  # For consistency
        "text_payload": None,
        "agent_a_status": AgentStatus.OK,
        "pipeline_status": AgentStatus.OK,
        "gate_decision": "skip_llm",
    }


# 
# DB PERSISTENCE NODE
# 

async def persist_to_db(state: AgentState) -> dict:
    """
    Persist pipeline results to database.
    
    Disabled by default. Set ENABLE_DB_PERSISTENCE=true to enable.
    """
    application_id = state.get("application_id")
    if not application_id:
        logger.debug("persist_to_db: no application_id in state — skipping DB write")
        return {}
    
    # Check if DB persistence is enabled
    if not os.getenv("ENABLE_DB_PERSISTENCE", "").lower() in ("true", "1", "yes"):
        logger.debug("persist_to_db: DB persistence disabled (set ENABLE_DB_PERSISTENCE=true to enable)")
        return {}
    
    # Import here to avoid requiring asyncpg when DB is disabled
    try:
        from ..db.repository import persist_pipeline_results
    except ImportError:
        logger.error("persist_to_db: db repository not available")
        return {}
    
    # Gather all required data
    final_report = state.get("final_report_json", {})
    if not final_report:
        logger.warning("persist_to_db: no final_report_json in state — skipping DB write")
        return {}
    
    # Updated state keys for Azure agent numbering
    agent_outputs = {
        "agent_2": state.get("agent_2_output", {}),  # Consistency Checker
        "agent_3": state.get("agent_3_output", {}),  # Skills Assessor
        "agent_4": state.get("agent_4_output", {}),  # Risk Analyzer
        "agent_5": state.get("agent_5_output", {}),  # Career Progression
        "agent_6": state.get("agent_6_output", {}),  # Depth Analyzer
    }
    
    timing = state.get("timing", {})
    jd_match_result = state.get("jd_match_result", {})
    risk_result = state.get("risk_result", {})
    gate_decision = state.get("gate_decision", "run_llm")
    
    # Persist to database
    try:
        report_id = await persist_pipeline_results(
            application_id=application_id,
            final_report=final_report,
            agent_outputs=agent_outputs,
            timing=timing,
            jd_match_result=jd_match_result,
            risk_result=risk_result,
            gate_decision=gate_decision,
        )
        
        logger.info(f"persist_to_db: successfully persisted report_id={report_id}")
        return {"db_report_id": report_id}
        
    except Exception as e:
        logger.error(f"persist_to_db: failed to persist results: {e}")
        return {}


# 
# TIMING ACCUMULATOR NODE
# 

def _accumulate_timing(state: AgentState, new_timings: Dict[str, int]) -> Dict[str, Any]:
    """Accumulate timing information."""
    existing = dict(state.get("timing") or {})
    existing.update(new_timings)
    return {"timing": existing}


async def jd_matcher_node(state: AgentState) -> dict:
    """JD Matcher node with timing."""
    t0 = time.monotonic()
    result = await run_jd_matcher(state)
    ms = max(1, int((time.monotonic() - t0) * 1000))
    return {**result, **_accumulate_timing(state, {"jd_matcher": ms})}


async def risk_analyzer_node(state: AgentState) -> dict:
    """Risk Analyzer Tier 1 node with timing (local NLP only)."""
    t0 = time.monotonic()
    result = await run_risk_tier1(state)
    ms = max(1, int((time.monotonic() - t0) * 1000))
    return {**result, **_accumulate_timing(state, {"risk_analyzer": ms})}


# 
# CONDITIONAL EDGE FUNCTIONS
# 

def route_after_load(state: AgentState) -> str:
    """Route after load_payload."""
    if state.get("agent_a_status") == AgentStatus.FAILED:
        return END
    return "jd_matcher"


def route_after_local_tier(state: AgentState) -> str:
    """Route after Tier 1 agents (gate check)."""
    # Stage 1 stops at Tier 1 — caller only needs the JD match score.
    # Don't burn LLM tokens on an empty transcript.
    if state.get("stage") == 1:
        logger.info("Gate: STAGE 1 — Tier 1 only, skipping LLM agents")
        return END
    decision = evaluate_gate(state)
    return "build_gate_reject" if decision == "skip_llm" else "preprocess"


# 
# GRAPH CONSTRUCTION
# 

def build_graph() -> StateGraph:
    """Build and compile the LangGraph. Called once at module load."""
    graph = StateGraph(AgentState)

    # Add nodes
    graph.add_node("load_payload", load_payload)
    graph.add_node("jd_matcher", jd_matcher_node)
    graph.add_node("risk_analyzer", risk_analyzer_node)
    graph.add_node("build_gate_reject", build_gate_reject_payload)
    graph.add_node("preprocess", preprocess)
    graph.add_node("run_preprocessor", run_preprocessor)
    
    # LLM agents (updated function names for Azure)
    graph.add_node("agent_2", run_consistency_checker)  # Agent 2: Consistency
    graph.add_node("agent_6", run_depth_analyzer)       # Agent 6: Depth
    graph.add_node("agent_4", run_risk_llm_analysis)    # Agent 4: Risk LLM Analysis
    graph.add_node("agent_5", run_career_progression)   # Agent 5: Career Progression
    graph.add_node("agent_3", run_skills_assessor)      # Agent 3: Final Synthesis
    
    graph.add_node("persist_to_db", persist_to_db)

    # Set entry point
    graph.set_entry_point("load_payload")

    # Add edges
    graph.add_edge("jd_matcher", "risk_analyzer")
    
    # After timeline parsing, run LLM preprocessor then branch out
    graph.add_edge("preprocess", "run_preprocessor")
    graph.add_edge("run_preprocessor", "agent_2")  # Consistency Checker
    graph.add_edge("run_preprocessor", "agent_6")  # Depth Analyzer
    graph.add_edge("run_preprocessor", "agent_4")  # Risk LLM Analysis
    graph.add_edge("run_preprocessor", "agent_5")  # Career Progression
    
    # Merge back at Agent 3 (Skills Assessor - Final Synthesis)
    graph.add_edge("agent_2", "agent_3")
    graph.add_edge("agent_6", "agent_3")
    graph.add_edge("agent_4", "agent_3")
    graph.add_edge("agent_5", "agent_3")
    
    graph.add_edge("agent_3", "persist_to_db")
    graph.add_edge("build_gate_reject", "persist_to_db")
    graph.add_edge("persist_to_db", END)

    # Add conditional edges
    graph.add_conditional_edges(
        "load_payload",
        route_after_load,
        {"jd_matcher": "jd_matcher", END: END},
    )
    graph.add_conditional_edges(
        "risk_analyzer",
        route_after_local_tier,
        {
            "preprocess": "preprocess",
            "build_gate_reject": "build_gate_reject",
            END: END,
        },
    )

    return graph.compile()


# Compile graph once at module load
_COMPILED_GRAPH = build_graph()
logger.info("LangGraph compiled (one-time initialization)")


# 
# PUBLIC API
# 

async def run_pipeline(
    resume_text: str,
    transcript_text: str,
    job_description: str = "",
    application_id: str = "",
    candidate_self_assessment: Optional[Dict[str, str]] = None,
    question_difficulty_map: Optional[Dict[str, Any]] = None,
    stage: int = 2,
) -> Dict[str, Any]:
    """
    Run the hiring evaluation pipeline.

    Args:
        stage: 1 = resume-only screening (Tier 1 NLP, no LLM).
               2 = full pipeline with audio transcript + LLM agents (default).
    """
    initial_state: AgentState = {
        "resume_text": resume_text,
        "transcript_text": transcript_text,
        "job_description": job_description,
        "application_id": application_id,
        "stage": stage,
        "candidate_self_assessment": candidate_self_assessment or {},
        "question_difficulty_map": question_difficulty_map or {},
        "timing": {},
        "llm_metadata": {},
        "retry_counts": {},
    }

    try:
        final_state = await _COMPILED_GRAPH.ainvoke(initial_state)
    finally:
        # Clean up LLM clients to prevent event loop issues
        try:
            from ..llm.client import cleanup_all_clients
            await cleanup_all_clients()
        except ImportError:
            pass  # LLM client not yet implemented

    # Return results matching the standardized schema
    # NOTE: Only human-readable aliases are returned, not agent_X_output keys
    return {
        # Metadata fields
        "stage": stage,
        "processing_uuid": application_id or final_state.get("application_id", ""),
        "gate_decision": final_state.get("gate_decision", "run_llm").upper(),  # RUN_LLM/SKIP_LLM
        "pipeline_status": str(final_state.get("pipeline_status", AgentStatus.OK)).upper(),
        
        # Timing
        "timing": {
            "total_time_ms": sum(final_state.get("timing", {}).values()),
            **final_state.get("timing", {})
        },
        
        # Final report
        "final_report_json": final_state.get("final_report_json"),
        
        # Tier 1 results with aliases
        "jd_match_result": final_state.get("jd_match_result", {}),
        "risk_result": final_state.get("risk_result", {}),
        
        # Agent outputs with human-readable names (ONLY these, no agent_X_output)
        "jd_matcher_output": final_state.get("jd_match_result", {}),  # Agent 1 alias
        "consistency_checker_output": final_state.get("agent_2_output"),  # Agent 2
        "skills_assessor_output": final_state.get("agent_3_output"),  # Agent 3
        "risk_analyzer_output": final_state.get("agent_4_output"),  # Agent 4
        "career_progression_output": final_state.get("agent_5_output"),  # Agent 5
        "depth_analyzer_output": final_state.get("agent_6_output"),  # Agent 6
        
        # Additional metadata
        "calibration_signals": final_state.get("calibration_signals", []),
        "db_report_id": final_state.get("db_report_id", ""),
    }


# 
# HELPERS
# 

def _record_error(
    state: AgentState,
    agent_id: str,
    node: str,
    error_type: str,
    message: str,
) -> List[AgentError]:
    """Record an error in the state."""
    existing = list(state.get("errors") or [])
    existing.append(AgentError(
        agent_id=agent_id,
        node=node,
        error_type=error_type,
        message=message,
    ))
    return existing
