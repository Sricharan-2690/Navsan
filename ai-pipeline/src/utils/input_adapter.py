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
    
    # Payload comes from analyze.py (request.dict()) which is snake_case.
    # Fall back to camelCase only for any legacy/test callers.
    processing_uuid = payload.get("processing_uuid") or payload.get("processingUuid", "")
    tenant_id = payload.get("tenant_id") or payload.get("tenantId", "")
    job_id = payload.get("job_id") or payload.get("jobId", "")
    callback_url = payload.get("callback_url") or payload.get("callbackUrl", "")

    job_description = payload.get("job_description") or payload.get("jobDescription", "")

    non_sensitive = payload.get("non_sensitive_data") or payload.get("nonSensitiveData") or {}
    form_data = payload.get("form_data") or payload.get("formData") or {}
    transcript = payload.get("transcript") or {}

    resume_text = _build_resume_from_nonsensitive(non_sensitive)
    transcript_text = _build_transcript_from_questions(transcript)
    candidate_self_assessment = _extract_self_assessment(form_data, non_sensitive)
    question_difficulty_map = _build_difficulty_map(transcript, non_sensitive)
    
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
    Build resume text from nonSensitiveData structure (Stage 1 output format).
    
    Structure:
    {
        "summary": "...",
        "skills": {
            "primary": ["Python", "AWS"],
            "secondary": ["Docker", "CI/CD"]
        },
        "experience": [
            {
                "title": "Senior Engineer",
                "company": "TechCorp",
                "start": "2022-03",
                "end": "Present",
                "highlights": ["Led migration...", "Reduced latency..."]
            }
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
    
    # Skills - Handle both dict format (Stage 1) and list format (legacy)
    skills = non_sensitive.get("skills", [])
    if skills:
        lines.append("SKILLS")
        if isinstance(skills, dict):
            # Stage 1 format: {"primary": [...], "secondary": [...]}
            all_skills = []
            all_skills.extend(skills.get("primary", []))
            all_skills.extend(skills.get("secondary", []))
            lines.append(", ".join(all_skills))
        elif isinstance(skills, list):
            # Legacy flat list format
            lines.append(", ".join(skills))
        lines.append("")
    
    # Experience - Handle both Stage 1 format (title/start/end/highlights) and legacy format (role/duration/description)
    experience = non_sensitive.get("experience", [])
    if experience:
        lines.append("WORK EXPERIENCE")
        for exp in experience:
            # Stage 1 format uses "title", legacy uses "role"
            title = exp.get("title") or exp.get("role", "")
            company = exp.get("company", "")
            
            # Stage 1 format uses "start"/"end", legacy uses "duration"
            if "start" in exp and "end" in exp:
                duration = f"{exp['start']} to {exp['end']}"
            else:
                duration = exp.get("duration", "")
            
            lines.append(f"{title} at {company} ({duration})")
            
            # Stage 1 format uses "highlights" array, legacy uses "description" string
            highlights = exp.get("highlights", [])
            if highlights:
                for highlight in highlights:
                    lines.append(f"  • {highlight}")
            else:
                description = exp.get("description", "")
                if description:
                    lines.append(f"  {description}")
            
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


def _extract_self_assessment(form_data: Dict[str, Any], non_sensitive: Dict[str, Any]) -> Dict[str, str]:
    """
    Extract self-assessment from formData or nonSensitiveData.
    
    Can be in either:
    - formData.self_assessment
    - nonSensitiveData.self_assessment (added by test code or frontend)
    """
    # Check formData first
    if "self_assessment" in form_data:
        return form_data.get("self_assessment", {})
    
    # Check nonSensitiveData second
    if "self_assessment" in non_sensitive:
        return non_sensitive.get("self_assessment", {})
    
    # Otherwise return empty dict
    return {}


def _build_difficulty_map(transcript: Dict[str, Any], non_sensitive: Dict[str, Any] = None) -> Dict[str, Any]:
    """
    Build question difficulty map from transcript or nonSensitiveData.
    
    Can extract from:
    1. transcript.questions[].difficulty (maps question text to difficulty)
    2. nonSensitiveData.question_difficulty (direct topic -> difficulty mapping)
    
    Priority: nonSensitiveData.question_difficulty > transcript.questions[].difficulty
    """
    difficulty_map = {}
    
    # First, try to get from nonSensitiveData (direct topic mapping)
    if non_sensitive and "question_difficulty" in non_sensitive:
        return non_sensitive.get("question_difficulty", {})
    
    # Otherwise, build from transcript questions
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
    Lightweight sanity check on a Stage 2 payload.

    The router (analyze.py) is the real schema gate; this is for callers that
    bypass FastAPI validation (e.g. tests, internal retriggers).
    """
    processing_uuid = payload.get("processing_uuid") or payload.get("processingUuid")
    if not processing_uuid:
        return False, "Missing required field: processing_uuid"

    job_description = payload.get("job_description") or payload.get("jobDescription")
    if not job_description:
        return False, "Missing required field: job_description"

    # Stage 2 needs at least one source of transcript content — either an audio
    # blob to transcribe, or pre-built questions in the transcript field.
    has_audio = bool(payload.get("audio_blob_url") or payload.get("audioBlobUrl"))
    transcript = payload.get("transcript") or {}
    has_questions = bool(transcript.get("questions"))
    if not has_audio and not has_questions:
        return False, "Stage 2 requires either audio_blob_url or transcript.questions"

    stage = payload.get("stage", 2)
    if stage != 2:
        return False, f"Invalid stage: {stage}, expected 2"

    return True, ""
