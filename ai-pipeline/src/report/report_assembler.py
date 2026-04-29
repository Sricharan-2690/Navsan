"""
Report Assembler

Combines outputs from all agents into a final evaluation report.
"""
import logging
from typing import Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)


async def assemble_final_report(
    application_id: str,
    agent_outputs: Dict[str, Any],
    tier1_outputs: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Assemble final report from all agent outputs.
    
    Args:
        application_id: Application identifier
        agent_outputs: Dict with all agent outputs (agent_2 through agent_6)
        tier1_outputs: Dict with Tier 1 outputs (jd_match, risk)
        
    Returns:
        Final report dict
        
    TODO: Implement report assembly:
    1. Extract key information from each agent
    2. Combine into structured report
    3. Add metadata (timestamps, processing times)
    4. Validate report structure
    5. Return complete report
    """
    logger.info(f"Assembling final report for application {application_id}")
    
    # Extract agent outputs
    skills_assessor_output = agent_outputs.get("agent_3_output", {})
    
    # Build report structure
    report = {
        "report_id": f"report_{application_id}_{int(datetime.utcnow().timestamp())}",
        "application_id": application_id,
        "created_at": datetime.utcnow().isoformat() + "Z",
        
        # From Skills Assessor (Agent 3)
        "evaluation_summary": skills_assessor_output.get("evaluation_summary", {}),
        "score_breakdown": skills_assessor_output.get("score_breakdown", {}),
        "core_skill_analysis": skills_assessor_output.get("core_skill_analysis", []),
        "missing_skills": skills_assessor_output.get("missing_skills", []),
        "strengths": skills_assessor_output.get("strengths", []),
        "interview_guidance": skills_assessor_output.get("interview_guidance", {}),
        "final_decision": skills_assessor_output.get("final_decision", {}),
        "signal_quality": skills_assessor_output.get("signal_quality", {}),
        
        # Agent outputs (for audit trail)
        "agent_outputs": agent_outputs,
        "tier1_outputs": tier1_outputs,
        
        # Metadata
        "metadata": {
            "agents_used": list(agent_outputs.keys()),
            "tier1_gate_passed": True,
            "processing_complete": True
        }
    }
    
    logger.info(f"Report assembled: {report['report_id']}")
    
    return report


async def generate_summary(report: Dict[str, Any]) -> Dict[str, Any]:
    """
    Generate executive summary from full report.
    
    Args:
        report: Full evaluation report
        
    Returns:
        Summary dict
    """
    logger.info("Generating report summary")
    
    evaluation_summary = report.get("evaluation_summary", {})
    final_decision = report.get("final_decision", {})
    
    summary = {
        "application_id": report.get("application_id"),
        "recommendation": evaluation_summary.get("recommendation"),
        "overall_score": evaluation_summary.get("overall_score"),
        "role_fit": evaluation_summary.get("role_fit"),
        "key_strengths": report.get("strengths", [])[:3],
        "key_concerns": final_decision.get("justification", {}).get("concerns", [])[:3],
        "hiring_manager_note": final_decision.get("hiring_manager_note")
    }
    
    return summary
