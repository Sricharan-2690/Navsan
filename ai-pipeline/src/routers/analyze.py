"""
Stage 2: Full Analysis Router

POST /analyze endpoint - Called by bridge worker after interview audio processing.
Runs all 6 agents for comprehensive candidate evaluation.
Implements async processing with callback pattern.
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, ConfigDict
from typing import Dict, Any, Optional
import logging

logger = logging.getLogger(__name__)

router = APIRouter()


class AnalyzeRequest(BaseModel):
    # Stay snake_case to match screen.py and the bridge worker payload.
    # Most fields are optional because Stage 2 dispatches happen in different
    # contexts (full audio submission vs manual recruiter retrigger) and not
    # every caller has every field.
    model_config = ConfigDict(populate_by_name=True)

    processing_uuid: str
    tenant_id: Optional[str] = None
    tenant_db_name: Optional[str] = None
    job_id: Optional[str] = None
    callback_url: Optional[str] = None
    job_description: Optional[str] = None
    audio_blob_url: Optional[str] = None
    resume_blob_url: Optional[str] = None
    non_sensitive_data: Optional[Dict[str, Any]] = None
    form_data: Optional[Dict[str, Any]] = None
    job_details: Optional[Dict[str, Any]] = None
    transcript: Optional[Dict[str, Any]] = None
    stage: Optional[int] = 2


class AnalyzeResponse(BaseModel):
    """Response model for full analysis (async)."""
    processing_uuid: str
    status: str  # "accepted"
    message: str
    estimated_completion_seconds: int


@router.post("/analyze", response_model=AnalyzeResponse, status_code=202)
async def analyze_candidate(request: AnalyzeRequest, background_tasks: BackgroundTasks):
    """
    Stage 2: Full analysis using all 6 agents (ASYNC).
    
    Implements BullMQ bridge pattern:
    1. Returns 202 Accepted immediately
    2. Processes in background
    3. Posts results to callback endpoint when complete
    
    Runs:
    - Agent 1 (JD Matcher): Skill matching and semantic similarity
    - Agent 2 (Consistency Checker): Resume vs transcript consistency
    - Agent 3 (Skills Assessor): Final synthesis and scoring
    - Agent 4 (Risk Analyzer): Credibility and risk assessment
    - Agent 5 (Career Progression): Career trajectory analysis
    - Agent 6 (Depth Analyzer): Topic depth and behavioral assessment
    
    Args:
        request: Stage 2 analysis request with new format
        background_tasks: FastAPI background tasks
        
    Returns:
        202 Accepted with processing status
    """
    logger.info(f"Received Stage 2 analysis request (UUID: {request.processing_uuid})")

    try:
        from ..services.task_manager import task_manager

        task_id = task_manager.create_task(
            processing_uuid=request.processing_uuid,
            task_type="analyze",
            payload=request.dict()
        )

        background_tasks.add_task(_process_analysis_task, task_id)

        return AnalyzeResponse(
            processing_uuid=request.processing_uuid,
            status="accepted",
            message="Stage 2 analysis request accepted for processing",
            estimated_completion_seconds=120
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to accept analysis request {request.processing_uuid}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to accept analysis request: {str(e)}"
        )


async def _process_analysis_task(task_id: str):
    """Background task to process analysis."""
    try:
        from ..services.task_manager import task_manager
        await task_manager.process_task(task_id)
    except Exception as e:
        logger.error(f"Background analysis task {task_id} failed: {e}")


@router.get("/analyze/status/{processing_uuid}")
async def get_analysis_status(processing_uuid: str):
    """
    Get status of an analysis request.
    
    Args:
        processing_uuid: Processing UUID to check
        
    Returns:
        Current status of the analysis request
    """
    try:
        from ..services.task_manager import task_manager
        
        task = task_manager.get_task_by_uuid(processing_uuid)
        if not task:
            raise HTTPException(status_code=404, detail="Processing UUID not found")
        
        return {
            "processing_uuid": processing_uuid,
            "status": task["status"],
            "created_at": task["created_at"].isoformat(),
            "started_at": task["started_at"].isoformat() if task["started_at"] else None,
            "completed_at": task["completed_at"].isoformat() if task["completed_at"] else None,
            "error": task.get("error")
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get analysis status for {processing_uuid}: {e}")
        raise HTTPException(status_code=500, detail="Failed to get status")
