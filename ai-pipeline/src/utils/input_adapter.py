"""
Input Adapter for Stage 2 Processing

Converts the incoming Stage 2 payload format to the internal pipeline format.
"""

from typing import Dict, Any, Optional
import logging

logger = logging.getLogger(__name__)


def adapt_stage2_input(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convert Stage 2 input format to internal pipeline format.
    
    Input format (from backend):
    {
        "stage": 2,
        "processingUuid": "anon-uuid-7788-xyz",
        "tenantId": "...",
        "tenantDbName": "...",
        "jobId": "...",
        "audioBlobUrl": "...",
        "callbackUrl": "...",
        "nonSensitiveData": {
            "summary": "...",
            "skills": [...],
            "experience": [...],
            "projects": [...],
            "education": [...],
            "metadata": {}
        },
        "formData": {
            "years_of_experience": 4.5,
            "current_role": "...",
            "notice_period": "..."
        },
        "jobDescription": "...",
        "transcript": {
            "questions": [
                {
                    "qid": "...",
                    "question": "...",
                    "difficulty": "...",
                    "answer": "..."
                }
            ]
        }
    }
    
    Output format (for pipeline):
    {
        "resume_text": "...",
        "transcript_text": "...",
        "job_description": "...",
        "application_id": "...",
        "candidate_self_assessment": {...},
        "question_difficulty_map": {...},
        "callback_url": "...",
        "tenant_id": "...",
        "job_id": "..."
    }
    """
    
    # Extract basic fields
    processing_uuid = payload.get("processingUuid", "")
    tenant_id = payload.get("tenantId", "")
    job_id = payload.get("jobId", "")
    callback_url = payload.get("callbackUrl", "")
    
    # Extract job description
    job_description = payload.get("jobDescription", "")
    
    # Build resume text from nonSensitiveData
    resume_text = _build_resume_from_nonsensitive(payload.get("nonSensitiveData", {}))
    
    # Build transcript text from transcript questions
    transcript_text = _build_transcript_from_questions(payload.get("transcript", {}))
    
    # Extract self-assessment from formData (if available)
    candidate_self_assessment = _extract_self_assessment(payload.get("formData", {}))
    
    # Build question difficulty map
    question_difficulty_map = _build_difficulty_map(payload.get("transcript", {}))
    
    # Return adapted format
    adapted = {
        "resume_text": resume_text,
        "transcript_text": transcript_text,
        "job_description": job_description,
        "application_id": processing_uuid,
        "candidate_self_assessment": candidate_self_assessment,
        "question_difficulty_map": question_difficulty_map,
        
        # Additional metadata for callback
        "callback_url": callback_url,
        "tenant_id": tenant_id,
        "job_id": job_id,
        "processing_uuid": processing_uuid,
    }
    
    logger.info(
        f"Adapted Stage 2 input: processing_uuid={processing_uuid}, "
        f"resume_length={len(resume_text)}, transcript_length={len(transcript_text)}"
    )
    
    return adapted


def _build_resume_from_nonsensitive(non_sensitive: Dict[str, Any]) -> str:
    """
    Build resume text from nonSensitiveData structure.
    
    Structure:
    {
        "summary": "...",
        "skills": ["Node.js", "PostgreSQL"],
        "experience": [
            {"role": "SDE", "company": "TechCorp", "duration": "2 years"}
        ],
        "projects": [...],
        "education": [...],
        "metadata": {}
    }
    """
    lines = []
    
    # Summary
    summary = non_sensitive.get("summary", "")
    if summary:
        lines.append("PROFESSIONAL SUMMARY")
        lines.append(summary)
        lines.append("")
    
    # Skills
    skills = non_sensitive.get("skills", [])
    if skills:
        lines.append("SKILLS")
        lines.append(", ".join(skills))
        lines.append("")
    
    # Experience
    experience = non_sensitive.get("experience", [])
    if experience:
        lines.append("WORK EXPERIENCE")
        for exp in experience:
            role = exp.get("role", "")
            company = exp.get("company", "")
            duration = exp.get("duration", "")
            description = exp.get("description", "")
            
            lines.append(f"{role} at {company} ({duration})")
            if description:
                lines.append(description)
            lines.append("")
    
    # Projects
    projects = non_sensitive.get("projects", [])
    if projects:
        lines.append("PROJECTS")
        for proj in projects:
            name = proj.get("name", "")
            description = proj.get("description", "")
            technologies = proj.get("technologies", [])
            
            lines.append(f"• {name}")
            if description:
                lines.append(f"  {description}")
            if technologies:
                lines.append(f"  Technologies: {', '.join(technologies)}")
            lines.append("")
    
    # Education
    education = non_sensitive.get("education", [])
    if education:
        lines.append("EDUCATION")
        for edu in education:
            degree = edu.get("degree", "")
            institution = edu.get("institution", "")
            year = edu.get("year", "")
            
            lines.append(f"{degree} from {institution} ({year})")
        lines.append("")
    
    return "\n".join(lines)


def _build_transcript_from_questions(transcript: Dict[str, Any]) -> str:
    """
    Build transcript text from questions array.
    
    Structure:
    {
        "questions": [
            {
                "qid": "mock-q-1",
                "question": "Tell me about your experience with Redis.",
                "difficulty": "Intermediate",
                "answer": "I have used Redis extensively..."
            }
        ]
    }
    """
    lines = []
    questions = transcript.get("questions", [])
    
    for qa in questions:
        question = qa.get("question", "")
        answer = qa.get("answer", "")
        
        if question:
            lines.append(f"Interviewer: {question}")
        
        if answer and answer != "Pending Azure STT":
            lines.append(f"Candidate: {answer}")
        
        lines.append("")
    
    return "\n".join(lines)


def _extract_self_assessment(form_data: Dict[str, Any]) -> Dict[str, str]:
    """
    Extract self-assessment from formData.
    
    This is a placeholder - actual self-assessment structure depends on
    what's available in formData.
    """
    # For now, return empty dict
    # TODO: Map formData fields to self-assessment structure if available
    return {}


def _build_difficulty_map(transcript: Dict[str, Any]) -> Dict[str, Any]:
    """
    Build question difficulty map from transcript.
    
    Maps question text to difficulty level.
    """
    difficulty_map = {}
    questions = transcript.get("questions", [])
    
    for qa in questions:
        question = qa.get("question", "")
        difficulty = qa.get("difficulty", "")
        
        if question and difficulty:
            # Normalize difficulty to lowercase
            difficulty_map[question] = difficulty.lower()
    
    return difficulty_map


def validate_stage2_input(payload: Dict[str, Any]) -> tuple[bool, str]:
    """
    Validate Stage 2 input payload.
    
    Returns:
        (is_valid, error_message)
    """
    required_fields = [
        "stage",
        "processingUuid",
        "jobDescription",
        "transcript"
    ]
    
    for field in required_fields:
        if field not in payload:
            return False, f"Missing required field: {field}"
    
    # Validate stage is 2
    if payload.get("stage") != 2:
        return False, f"Invalid stage: {payload.get('stage')}, expected 2"
    
    # Validate transcript has questions
    transcript = payload.get("transcript", {})
    questions = transcript.get("questions", [])
    if not questions:
        return False, "Transcript must contain at least one question"
    
    return True, ""
