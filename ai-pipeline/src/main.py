"""
Main entry point for AI Pipeline Stage 2 processing.

This module handles the incoming Stage 2 payload, adapts it to internal format,
runs the pipeline, and returns results in the expected format.
"""

import asyncio
import logging
from typing import Dict, Any

from .utils.input_adapter import adapt_stage2_input, validate_stage2_input
from .agents.orchestrator import run_pipeline

logger = logging.getLogger(__name__)


async def process_stage2(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Process Stage 2 evaluation request.
    
    Args:
        payload: Stage 2 input payload with processingUuid, jobDescription, transcript, etc.
        
    Returns:
        Result dict with stage, processing_uuid, agent outputs, etc.
    """
    # Validate input
    is_valid, error_msg = validate_stage2_input(payload)
    if not is_valid:
        logger.error(f"Invalid Stage 2 input: {error_msg}")
        return {
            "stage": 2,
            "processing_uuid": payload.get("processingUuid", ""),
            "pipeline_status": "FAILED",
            "error": error_msg
        }
    
    # Adapt input format
    try:
        adapted_input = adapt_stage2_input(payload)
    except Exception as e:
        logger.error(f"Failed to adapt input: {e}")
        return {
            "stage": 2,
            "processing_uuid": payload.get("processingUuid", ""),
            "pipeline_status": "FAILED",
            "error": f"Input adaptation failed: {str(e)}"
        }
    
    # Run pipeline
    try:
        result = await run_pipeline(
            resume_text=adapted_input["resume_text"],
            transcript_text=adapted_input["transcript_text"],
            job_description=adapted_input["job_description"],
            application_id=adapted_input["application_id"],
            candidate_self_assessment=adapted_input.get("candidate_self_assessment"),
            question_difficulty_map=adapted_input.get("question_difficulty_map"),
        )
        
        # Add callback metadata to result
        result["callback_url"] = adapted_input.get("callback_url", "")
        result["tenant_id"] = adapted_input.get("tenant_id", "")
        result["job_id"] = adapted_input.get("job_id", "")
        
        return result
        
    except Exception as e:
        logger.error(f"Pipeline execution failed: {e}", exc_info=True)
        return {
            "stage": 2,
            "processing_uuid": payload.get("processingUuid", ""),
            "pipeline_status": "FAILED",
            "error": f"Pipeline execution failed: {str(e)}"
        }


def main():
    """
    Main entry point for testing.
    """
    import json
    import sys
    
    if len(sys.argv) < 2:
        print("Usage: python -m src.main <input_json_file>")
        sys.exit(1)
    
    input_file = sys.argv[1]
    
    # Load input
    with open(input_file, 'r', encoding='utf-8') as f:
        payload = json.load(f)
    
    # Process
    result = asyncio.run(process_stage2(payload))
    
    # Output
    print(json.dumps(result, indent=2, default=str))


if __name__ == "__main__":
    main()
