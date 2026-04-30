"""
Report Models

Pydantic models for evaluation reports and final decisions.
"""
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field
from datetime import datetime
from enum import Enum


class RecommendationType(str, Enum):
    """Final recommendation types"""
    STRONG_PROCEED = "strong_proceed"
    PROCEED = "proceed"
    HOLD = "hold"
    DECLINE = "decline"


class RoleFit(str, Enum):
    """Role fit classification"""
    EXACT_FIT = "exact_fit"
    ADJACENT_FIT = "adjacent_fit"
    STRETCH_FIT = "stretch_fit"


class FinalReport(BaseModel):
    """
    Final evaluation report combining all agent outputs.
    
    This is the primary output of the AI pipeline.
    """
    # Identifiers
    report_id: Optional[str] = None
    application_id: Optional[str] = None
    candidate_id: Optional[str] = None
    job_id: Optional[str] = None
    
    # Evaluation summary
    recommendation: RecommendationType
    overall_score: float = Field(..., ge=0.0, le=1.0)
    role_fit: RoleFit
    summary_statement: str
    
    # Score breakdown
    score_breakdown: Dict[str, Any] = Field(
        ...,
        description="Detailed score breakdown with reasoning"
    )
    
    # Skill analysis
    core_skill_analysis: List[Dict[str, Any]] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    strengths: List[str] = Field(default_factory=list)
    
    # Interview guidance
    interview_guidance: Dict[str, Any] = Field(
        default_factory=dict,
        description="Recommended next steps and focus areas"
    )
    
    # Final decision
    final_decision: Dict[str, Any] = Field(
        ...,
        description="Decision with justification"
    )
    
    # Signal quality
    signal_quality: Dict[str, Any] = Field(
        default_factory=dict,
        description="Quality metrics for the evaluation"
    )
    
    # Agent outputs (for audit trail)
    agent_outputs: Optional[Dict[str, Any]] = Field(
        None,
        description="Raw outputs from all agents"
    )
    
    # Metadata
    metadata: Dict[str, Any] = Field(
        default_factory=dict,
        description="Processing metadata (agents used, timing, etc.)"
    )
    
    # Timestamps
    created_at: Optional[datetime] = None
    
    class Config:
        use_enum_values = True


class EvaluationSummary(BaseModel):
    """Quick summary of evaluation results"""
    application_id: str
    recommendation: RecommendationType
    overall_score: float
    role_fit: RoleFit
    key_strengths: List[str] = Field(default_factory=list, max_items=3)
    key_concerns: List[str] = Field(default_factory=list, max_items=3)
    hiring_manager_note: Optional[str] = None
    
    class Config:
        use_enum_values = True


class GateDecision(BaseModel):
    """
    Tier 1 gate decision (before full agent pipeline).
    
    Used for early filtering based on JD match and basic risk analysis.
    """
    application_id: str
    decision: str  # "proceed" or "reject"
    reason: str
    
    # Tier 1 scores
    jd_match_score: float
    risk_score: float
    
    # Matched/missing skills
    matched_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    
    # Timing
    processing_time_ms: int
    
    # Timestamp
    created_at: Optional[datetime] = None
