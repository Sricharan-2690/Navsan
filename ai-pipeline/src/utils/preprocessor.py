"""
Preprocessor Utilities

Text preprocessing and normalization for candidate data.

TODO: Move existing preprocessor.py logic here during Phase 4 completion.
"""
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)


def preprocess_candidate_data(
    resume_text: str,
    transcript_text: str,
    job_description: str,
    **kwargs
) -> Dict[str, Any]:
    """
    Preprocess candidate data for agent pipeline.
    
    Args:
        resume_text: Raw resume text
        transcript_text: Raw transcript text
        job_description: Raw job description
        **kwargs: Additional preprocessing options
        
    Returns:
        Dict with preprocessed data
        
    TODO: Implement full preprocessing logic from existing preprocessor.py
    """
    logger.info("Preprocessing candidate data")
    
    # Placeholder implementation
    return {
        "resume_text": resume_text,
        "transcript_text": transcript_text,
        "job_description": job_description,
        "candidate_turns": extract_candidate_turns(transcript_text),
        "transcript_word_count": len(transcript_text.split()),
        "resume_word_count": len(resume_text.split())
    }


def extract_candidate_turns(transcript: str) -> str:
    """
    Extract only candidate responses from transcript.
    
    Args:
        transcript: Full transcript
        
    Returns:
        Candidate turns only
        
    TODO: Implement robust turn extraction
    """
    # Simple placeholder
    lines = transcript.split('\n')
    candidate_lines = [
        line for line in lines
        if line.lower().startswith('candidate:')
    ]
    return '\n'.join(candidate_lines)


def normalize_text(text: str) -> str:
    """
    Normalize text (whitespace, encoding, etc.).
    
    Args:
        text: Raw text
        
    Returns:
        Normalized text
    """
    if not text:
        return ""
    
    # Remove extra whitespace
    text = ' '.join(text.split())
    
    return text.strip()


# 
# AGENT 5 CONTEXT COMPRESSION
# 

def compress_agent_output(agent_name: str, output: Dict[str, Any]) -> str:
    """
    Balanced compression for Agent 5 context - preserves signal diversity.
    
    Extracts critical signals while maintaining enough detail to prevent
    score anchoring and enable nuanced evaluation.
    
    Target: ~300-500 chars per agent (was ~150-250, too aggressive)
    Format: structured text optimized for Agent 5 synthesis.
    """
    import json
    
    if agent_name == "agent_1" or agent_name == "agent_2":
        # Agent 2 in new structure = consistency_checker (was agent_1 in old)
        flags = output.get("inconsistencies", [])
        probes = output.get("areas_to_probe", [])
        high_flags = [f for f in flags if f.get("severity") == "high"]
        medium_flags = [f for f in flags if f.get("severity") == "medium"]
        calibration_flags = [f for f in flags if f.get("type") == "self_assessment_mismatch"]
        
        # Improved format: include top 3 issues by severity
        summary = f"Consistency: {len(flags)} flags ({len(high_flags)} high, {len(medium_flags)} medium), {len(calibration_flags)} calibration issues, {len(probes)} probes"
        
        # Add top 3 critical details (not just 1)
        critical_items = []
        for flag in (high_flags + medium_flags)[:3]:
            critical_items.append(f"{flag.get('type')} in {flag.get('topic', 'unknown')}")
        
        if critical_items:
            summary += f". Issues: {'; '.join(critical_items)}"
        
        # Add calibration mismatches (up to 2)
        if calibration_flags:
            cal_items = [f"{c.get('topic')} mismatch" for c in calibration_flags[:2]]
            summary += f". Calibration: {', '.join(cal_items)}"
        
        return summary

    elif agent_name == "agent_6":
        # Agent 6 = depth_analyzer (was agent_2 in old)
        topics = output.get("topics", [])
        overall = output.get("overall_depth", 0)
        deep = [t["name"] for t in topics if t.get("depth_level") == "deep"]
        adequate = [t["name"] for t in topics if t.get("depth_level") == "adequate"]
        shallow = [t["name"] for t in topics if t.get("depth_level") in ("shallow", "insufficient_signal")]
        sandbagging = [t["name"] for t in topics if (t.get("calibration_assessment") or {}).get("direction") == "sandbagging"]
        overreach = [t["name"] for t in topics if (t.get("calibration_assessment") or {}).get("direction") == "overreach"]
        
        # Improved format: show distribution, not just extremes
        summary = f"Depth: {overall:.2f} overall, {len(topics)} topics ({len(deep)} deep, {len(adequate)} adequate, {len(shallow)} weak)"
        
        # Show up to 3 topics per category (not just 2)
        if deep:
            summary += f". Strong: {', '.join(deep[:3])}"
        if adequate and len(adequate) <= 3:
            summary += f". Adequate: {', '.join(adequate)}"
        if shallow:
            summary += f". Weak: {', '.join(shallow[:3])}"
        
        # Calibration signals (up to 2 each)
        if sandbagging:
            summary += f". Sandbagging: {', '.join(sandbagging[:2])}"
        if overreach:
            summary += f". Overreach: {', '.join(overreach[:2])}"
        
        return summary

    elif agent_name == "agent_4":
        # Agent 4 = risk_analyzer
        risks = output.get("risks", [])
        credibility = output.get("credibility_score", 0)
        high_risks = [r for r in risks if r.get("severity") == "high"]
        medium_risks = [r for r in risks if r.get("severity") == "medium"]
        blocking = [r for r in risks if r.get("impact") == "blocking"]
        
        # Improved format: include top 3 risks (not just 1)
        summary = f"Risk: {credibility:.2f} credibility, {len(risks)} risks ({len(high_risks)} high, {len(medium_risks)} medium, {len(blocking)} blocking)"
        
        # Add top 3 risks by severity
        risk_items = []
        for risk in (high_risks + medium_risks)[:3]:
            risk_type = risk.get('type', 'unknown')
            impact = risk.get('impact', 'unknown')
            risk_items.append(f"{risk_type} ({impact})")
        
        if risk_items:
            summary += f". Risks: {'; '.join(risk_items)}"
        
        return summary

    elif agent_name == "agent_5":
        # Agent 5 = career_progression
        cp = output.get("career_progression", {})
        trajectory = cp.get("trajectory", "unknown")
        risk = output.get("trajectory_risk", "unknown")
        exp = output.get("experience_summary", {})
        total_years = exp.get("total_years", "?")
        relevant_years = exp.get("relevant_years", "?")
        dc = output.get("domain_consistency", {})
        domain_level = dc.get("level", "unknown")
        domain_score = dc.get("score", 0)
        
        # Improved format: add domain consistency signal
        summary = f"Career: {trajectory} trajectory, {risk} risk, {total_years}y total ({relevant_years}y relevant)"
        summary += f". Domain: {domain_level} consistency ({domain_score:.2f})"
        
        # Add trajectory evidence if available
        traj_evidence = cp.get("trajectory_evidence", [])
        if traj_evidence:
            summary += f". Evidence: {len(traj_evidence)} data points"
        
        return summary

    # Fallback for unknown agents
    return json.dumps(output)[:300]  # Increased from 200


def build_agent5_context(agent_outputs: Dict[str, Dict[str, Any]]) -> str:
    """
    Build the synthesized context block for Agent 5 (skills_assessor).
    
    Only pass summaries to Agent 5, not full outputs.
    Full outputs can exceed context window.
    Summaries are ~200-400 chars each, providing key signals without bloat.
    
    Args:
        agent_outputs: Dict with keys like "agent_2_output", "agent_4_output", etc.
        
    Returns:
        Formatted string with all agent summaries
    """
    # Map new agent names to old agent IDs for compression function
    agent_mapping = {
        "agent_2_output": "agent_2",  # consistency_checker
        "agent_4_output": "agent_4",  # risk_analyzer
        "agent_5_output": "agent_5",  # career_progression
        "agent_6_output": "agent_6",  # depth_analyzer
    }
    
    summaries = []
    for output_key, agent_id in agent_mapping.items():
        output = agent_outputs.get(output_key, {})
        if output:
            summary = compress_agent_output(agent_id, output)
            summaries.append(f"{agent_id}: {summary}")
    
    return "\n".join(summaries)
