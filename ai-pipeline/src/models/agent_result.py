"""
Agent Result Models

Type definitions for agent outputs and state management.
"""
from typing import Dict, Any, Optional, List, TypedDict, Annotated
from typing_extensions import TypedDict as TypedDictExt
from enum import Enum
import operator


class AgentStatus(str, Enum):
    """Agent execution status"""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    SKIPPED = "skipped"
    OK = "ok"


class AgentError(TypedDict, total=False):
    """Agent error information"""
    agent_id: str
    node: str
    error_type: str
    message: str


# Reducer function for timing dict - merges timing updates from parallel agents
def merge_timing(left: Dict[str, int], right: Dict[str, int]) -> Dict[str, int]:
    """Merge timing dictionaries from parallel agents."""
    result = dict(left) if left else {}
    if right:
        result.update(right)
    return result


# Reducer function for agent outputs - merges outputs from parallel agents
def merge_dict(left: Optional[Dict[str, Any]], right: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Merge dictionaries from parallel agents.
    
    This is critical for parallel agent execution in LangGraph.
    Without this reducer, only the last agent to complete would have its output saved.
    """
    result = dict(left) if left else {}
    if right:
        result.update(right)
    return result


class AgentState(TypedDict, total=False):
    """
    State object passed between agents in the pipeline.
    
    This is the core data structure that flows through the LangGraph workflow.
    Uses TypedDict (not BaseModel) as required by LangGraph.
    
    Keys that are updated by parallel agents use Annotated with a reducer function.
    """
    # Input data
    resume_text: str
    transcript_text: str
    job_description: str
    application_id: str
    # 1 = resume-only screening (Tier 1 NLP, no LLM). 2 = full audio + agents.
    stage: int
    candidate_self_assessment: Dict[str, str]
    question_difficulty_map: Dict[str, Any]
    
    # Calibration context
    calibration_context: Dict[str, Any]
    
    # Extracted topics (for Agent 6)
    extracted_topics: List[str]
    
    # Timeline (for Agent 5)
    timeline: List[Dict[str, Any]]
    
    # Preprocessed inputs
    preprocessed_inputs: Dict[str, Any]
    
    # Tier 1 results (JD Matcher, Risk Analyzer)
    jd_match_result: Dict[str, Any]
    risk_result: Dict[str, Any]
    tier1_risk_result: Dict[str, Any]
    
    # Agent outputs (using Azure naming: agent_2 through agent_6)
    # All use Annotated with merge_dict reducer for parallel execution
    agent_2_output: Annotated[Dict[str, Any], merge_dict]  # Consistency Checker
    agent_3_output: Annotated[Dict[str, Any], merge_dict]  # Skills Assessor
    agent_4_output: Annotated[Dict[str, Any], merge_dict]  # Risk Analyzer
    agent_5_output: Annotated[Dict[str, Any], merge_dict]  # Career Progression
    agent_6_output: Annotated[Dict[str, Any], merge_dict]  # Depth Analyzer
    
    # Agent status tracking
    agent_a_status: AgentStatus
    agent_2_status: AgentStatus
    agent_3_status: AgentStatus
    agent_4_status: AgentStatus
    agent_5_status: AgentStatus
    agent_6_status: AgentStatus
    pipeline_status: AgentStatus
    
    # Agent metadata (use merge_dict for parallel updates)
    agent_2_metadata: Annotated[Dict[str, Any], merge_dict]
    agent_3_metadata: Annotated[Dict[str, Any], merge_dict]
    agent_4_metadata: Annotated[Dict[str, Any], merge_dict]
    agent_5_metadata: Annotated[Dict[str, Any], merge_dict]
    agent_6_metadata: Annotated[Dict[str, Any], merge_dict]
    
    # Timing information - uses Annotated with reducer for parallel updates
    timing: Annotated[Dict[str, int], merge_timing]
    jd_matcher_time_ms: int
    risk_analyzer_time_ms: int
    consistency_checker_time_ms: int
    skills_assessor_time_ms: int
    career_progression_time_ms: int
    depth_analyzer_time_ms: int
    
    # LLM metadata
    llm_metadata: Dict[str, Any]
    retry_counts: Dict[str, int]
    
    # Error tracking
    errors: List[AgentError]
    
    # Gate decision (for Tier 1 filtering)
    gate_decision: str  # "run_llm" or "skip_llm"
    gate_reason: str
    
    # Final outputs
    final_report_json: Dict[str, Any]
    calibration_signals: List[Dict[str, Any]]
    db_report_id: str
    text_payload: Optional[Any]
