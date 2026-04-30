"""
Job Models

Pydantic models for job descriptions and requirements.
"""
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field
from datetime import datetime


class JobRequirement(BaseModel):
    """Individual job requirement"""
    requirement_type: str  # "required", "preferred", "nice_to_have"
    category: str  # "skill", "experience", "education", "certification"
    description: str
    importance: Optional[str] = None  # "critical", "important", "optional"


class JobDescription(BaseModel):
    """Structured job description"""
    job_id: str
    title: str
    department: Optional[str] = None
    location: Optional[str] = None
    
    # Description
    summary: str
    responsibilities: List[str] = Field(default_factory=list)
    
    # Requirements
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    required_experience_years: Optional[int] = None
    required_education: Optional[str] = None
    
    # Structured requirements
    requirements: List[JobRequirement] = Field(default_factory=list)
    
    # Compensation
    salary_range_min: Optional[float] = None
    salary_range_max: Optional[float] = None
    currency: Optional[str] = "USD"
    
    # Full text (for LLM processing)
    full_text: Optional[str] = None
    
    # Metadata
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    posted_by: Optional[str] = None
    
    class Config:
        json_schema_extra = {
            "example": {
                "job_id": "job_12345",
                "title": "Senior Backend Engineer",
                "summary": "We are looking for an experienced backend engineer...",
                "required_skills": ["Python", "FastAPI", "PostgreSQL", "AWS"],
                "preferred_skills": ["Kubernetes", "Redis", "Kafka"],
                "required_experience_years": 5,
                "salary_range_min": 120000,
                "salary_range_max": 180000
            }
        }


class JobPosting(BaseModel):
    """Job posting with application tracking"""
    posting_id: str
    job_description: JobDescription
    
    # Status
    status: str  # "open", "closed", "on_hold"
    
    # Application stats
    total_applications: int = 0
    applications_screened: int = 0
    applications_in_review: int = 0
    applications_rejected: int = 0
    
    # Dates
    posted_date: datetime
    closing_date: Optional[datetime] = None
    
    # Hiring team
    hiring_manager: Optional[str] = None
    recruiters: List[str] = Field(default_factory=list)
