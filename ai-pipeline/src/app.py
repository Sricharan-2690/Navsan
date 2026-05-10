"""
FastAPI Application for AI Pipeline

Main FastAPI application that includes all routers and handles Stage 2 processing.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import logging
import asyncio
import sys

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(levelname)-8s - %(name)-30s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)

logger = logging.getLogger(__name__)

# Import routers
from .routers import health, screen, analyze, parse_jd

# Create FastAPI app
app = FastAPI(
    title="AI Pipeline API",
    description="Resume evaluation and candidate screening pipeline",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(health.router, tags=["Health"])
app.include_router(screen.router, prefix="/api/v1", tags=["Screening"])
app.include_router(analyze.router, prefix="/api/v1", tags=["Analysis"])
app.include_router(parse_jd.router, prefix="/api/v1", tags=["Parse"])

# Add root-level aliases for backward compatibility
app.include_router(analyze.router, prefix="", tags=["Analysis (Root)"])


@app.on_event("startup")
async def startup_event():
    """Initialize services on startup."""
    logger.info("Starting AI Pipeline API...")
    
    # Initialize task manager
    try:
        from .services.task_manager import task_manager
        await task_manager.start()
        logger.info(" Task manager started")
    except Exception as e:
        logger.error(f"Failed to start task manager: {e}")
    
    # Initialize database pool (if configured)
    try:
        import os
        if os.environ.get("DATABASE_URL"):
            from .db.repository import init_pool
            init_pool()
            logger.info(" Database pool initialized")
        else:
            logger.info("ℹ Database not configured (DATABASE_URL not set)")
    except Exception as e:
        logger.warning(f"Database initialization failed: {e}")

    # Probe Stage 2 audio runtime (ffmpeg + Speech SDK + creds). Logs at error
    # level so a misconfigured container shows up at boot, not first job.
    try:
        from .services.transcriber import verify_runtime
        verify_runtime()
    except Exception as e:
        logger.error(f"Transcriber runtime probe failed: {e}")

    logger.info(" AI Pipeline API ready")


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown."""
    logger.info("Shutting down AI Pipeline API...")
    
    # Stop task manager
    try:
        from .services.task_manager import task_manager
        await task_manager.stop()
        logger.info(" Task manager stopped")
    except Exception as e:
        logger.error(f"Error stopping task manager: {e}")
    
    # Cleanup LLM clients
    try:
        from .llm.client import cleanup_all_clients
        await cleanup_all_clients()
        logger.info(" LLM clients cleaned up")
    except Exception as e:
        logger.warning(f"LLM cleanup warning: {e}")
    
    logger.info(" AI Pipeline API shutdown complete")


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "service": "AI Pipeline API",
        "version": "2.0.0",
        "status": "running",
        "endpoints": {
            "health": "/healthz, /readyz",
            "screening": "/v1/screen",
            "analysis": "/v1/analyze",
            "docs": "/docs"
        }
    }


# Windows event loop fix for development
if sys.platform.startswith('win'):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


if __name__ == "__main__":
    import uvicorn
    
    # Development server
    uvicorn.run(
        "src.app:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )