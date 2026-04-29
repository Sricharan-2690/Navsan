"""
Health Check Router

Provides health check endpoints for Kubernetes liveness and readiness probes.
"""
from fastapi import APIRouter
from pydantic import BaseModel
import logging

logger = logging.getLogger(__name__)

router = APIRouter()


class HealthResponse(BaseModel):
    """Health check response model."""
    status: str
    version: str
    service: str


@router.get("/healthz", response_model=HealthResponse)
async def health_check():
    """
    Liveness probe endpoint.
    
    Returns 200 if the service is running.
    Used by Kubernetes to determine if the pod should be restarted.
    """
    return {
        "status": "ok",
        "version": "1.0.0",
        "service": "ai-pipeline"
    }


@router.get("/readyz", response_model=HealthResponse)
async def readiness_check():
    """
    Readiness probe endpoint.
    
    Returns 200 if the service is ready to accept traffic.
    Used by Kubernetes to determine if the pod should receive requests.
    
    TODO: Add checks for:
    - Database connection
    - ML models loaded
    - External service availability
    """
    # TODO: Check database connection
    # TODO: Check ML models loaded
    # TODO: Check blob storage accessible
    
    return {
        "status": "ready",
        "version": "1.0.0",
        "service": "ai-pipeline"
    }
