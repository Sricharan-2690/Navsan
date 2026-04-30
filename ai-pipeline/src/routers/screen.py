"""
Stage 1: Initial Screening Router

POST /screen endpoint - Called by bridge worker after resume upload.
Runs Tier 1 agents (JD Matcher, Risk Analyzer) for initial gate decision.
Implements async processing with callback pattern.
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import logging
import uuid

logger = logging.getLogger(__name__)

router = APIRouter()


class ScreenRequest(BaseModel):
    # Required: tracking + matching context
    processing_uuid: str
    application_id: str
    job_description: str

    # Resume comes in one of two ways: blob URL (normal flow from API) or
    # already-extracted text (used in tests). At least one must be set.
    resume_blob_url: Optional[str] = None
    resume_text: Optional[str] = None

    # Tenant + job metadata, passed through so the callback can route back correctly
    tenant_id: Optional[str] = None
    tenant_db_name: Optional[str] = None
    job_id: Optional[str] = None
    match_threshold: Optional[int] = 60
    callback_url: Optional[str] = None
    candidate_id: Optional[str] = None

    def model_post_init(self, __context):
        if not self.resume_blob_url and not self.resume_text:
            raise ValueError("Either resume_blob_url or resume_text must be provided")


class ScreenResponse(BaseModel):
    """Response model for initial screening (async)."""
    processing_uuid: str
    status: str  # "accepted"
    message: str
    estimated_completion_seconds: int


@router.post("/screen", response_model=ScreenResponse, status_code=202)
async def screen_candidate(request: ScreenRequest, background_tasks: BackgroundTasks):
    """
    Stage 1: Initial screening using Tier 1 agents (ASYNC).
    
    Implements BullMQ bridge pattern:
    1. Returns 202 Accepted immediately
    2. Processes in background
    3. Posts results to callback endpoint when complete
    
    Runs:
    - JD Matcher (Agent 1): Semantic similarity and skill matching
    - Risk Analyzer Tier 1: Basic risk detection (buzzwords, vague phrases)
    
    Args:
        request: Screening request with processing_uuid
        background_tasks: FastAPI background tasks
        
    Returns:
        202 Accepted with processing status
    """
    logger.info(f"Received screening request for {request.application_id} (UUID: {request.processing_uuid})")
    
    try:
        # Import task manager
        from ..services.task_manager import task_manager
        
        # Create async task
        task_id = task_manager.create_task(
            processing_uuid=request.processing_uuid,
            task_type="screen",
            payload=request.dict()
        )
        
        # Schedule background processing
        background_tasks.add_task(_process_screening_task, task_id)
        
        return ScreenResponse(
            processing_uuid=request.processing_uuid,
            status="accepted",
            message="Screening request accepted for processing",
            estimated_completion_seconds=30
        )
        
    except Exception as e:
        logger.error(f"Failed to accept screening request {request.processing_uuid}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to accept screening request: {str(e)}"
        )


async def _process_screening_task(task_id: str):
    """Background task to process screening."""
    try:
        from ..services.task_manager import task_manager
        await task_manager.process_task(task_id)
    except Exception as e:
        logger.error(f"Background screening task {task_id} failed: {e}")


@router.get("/screen/status/{processing_uuid}")
async def get_screening_status(processing_uuid: str):
    """
    Get status of a screening request.
    
    Args:
        processing_uuid: Processing UUID to check
        
    Returns:
        Current status of the screening request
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
        logger.error(f"Failed to get screening status for {processing_uuid}: {e}")
        raise HTTPException(status_code=500, detail="Failed to get status")
