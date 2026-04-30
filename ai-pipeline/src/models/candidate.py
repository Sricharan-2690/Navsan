"""
Candidate Models

Pydantic models for candidate data structures.
"""
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field
from datetime import datetime


class TextSignalPayload(BaseModel):
    """
    Input payload for text-based candidate evaluation.
    
    This is the primary input format for the AI pipeline.
    """
    # Required fields
    resume_text: str = Field(..., description="Full resume text")
    transcript_text: str = Field(..., description="Full interview transcript")
    job_description: str = Field(..., description="Job description and requirements")
    
    # Optional metadata
    application_id: Optional[str] = Field(None, description="Unique application identifier")
    candidate_id: Optional[str] = Field(None, description="Candidate identifier")
    job_id: Optional[str] = Field(None, description="Job posting identifier")
    
    # Self-assessment data
    self_assessment: Optional[Dict[str, str]] = Field(
        None,
        description="Candidate's self-assessed skill levels (skill -> level)"
    )
    
    # Question difficulty mapping
    question_difficulty: Optional[Dict[str, str]] = Field(
        None,
        description="Interview question difficulty levels (topic -> difficulty)"
    )
    
    # Additional context
    candidate_form_data: Optional[Dict[str, Any]] = Field(
        None,
        description="Additional form data from candidate"
    )
    
    # Timestamps
    submitted_at: Optional[datetime] = Field(None, description="Submission timestamp")
    interview_date: Optional[datetime] = Field(None, description="Interview date")
    
    class Config:
        json_schema_extra = {
            "example": {
                "resume_text": "Senior Backend Engineer with 5 years experience...",
                "transcript_text": "Q: Tell me about your experience with Python...",
                "job_description": "We are looking for a Senior Backend Engineer...",
                "application_id": "app_12345",
                "self_assessment": {
                    "Python": "expert",
                    "AWS": "advanced",
                    "Kubernetes": "intermediate"
                },
                "question_difficulty": {
                    "Python": "medium",
                    "AWS": "hard",
                    "Kubernetes": "easy"
                }
            }
        }


class CandidateProfile(BaseModel):
    """Candidate profile information"""
    candidate_id: str
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    
    # Resume data
    resume_url: Optional[str] = None
    resume_text: Optional[str] = None
    
    # Experience
    years_of_experience: Optional[float] = None
    current_title: Optional[str] = None
    current_company: Optional[str] = None
    
    # Skills
    skills: List[str] = Field(default_factory=list)
    
    # Education
    education: List[Dict[str, Any]] = Field(default_factory=list)
    
    # Metadata
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class InterviewData(BaseModel):
    """Interview session data"""
    interview_id: str
    application_id: str
    candidate_id: str
    
    # Interview details
    interview_type: str  # "technical", "behavioral", "managerial"
    interview_date: datetime
    interviewer_name: Optional[str] = None
    
    # Transcript
    transcript_text: str
    transcript_url: Optional[str] = None
    audio_url: Optional[str] = None
    
    # Duration
    duration_minutes: Optional[int] = None
    
    # Self-assessment
    self_assessment: Optional[Dict[str, str]] = None
    question_difficulty: Optional[Dict[str, str]] = None
    
    # Metadata
    created_at: Optional[datetime] = None
