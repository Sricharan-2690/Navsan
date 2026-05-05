"""
Processing Service for AI Pipeline

Handles the actual AI processing logic for screening and analysis tasks.
Integrates with the existing orchestrator and agents.
"""
import logging
from typing import Dict, Any
import time

logger = logging.getLogger(__name__)


async def process_screening(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Process a screening request (Stage 1).
    
    Runs Tier 1 agents (JD Matcher, Risk Analyzer) for gate decision.
    
    Args:
        payload: Screening request payload
        
    Returns:
        Screening result with gate decision
    """
    try:
        logger.info(f"Starting screening for application {payload.get('application_id')}")

        # Get the resume text we'll feed into the agents.
        # Prefer pre-extracted text (mostly used in tests). Otherwise pull the file
        # from blob storage and extract it ourselves — this is the normal flow
        # because the API only stores the blob URL, not the raw text.
        resume_text = payload.get("resume_text") or ""
        if not resume_text:
            blob_url = payload.get("resume_blob_url")
            if not blob_url:
                raise ValueError("Neither resume_text nor resume_blob_url provided")
            from ..utils.resume_parser import download_and_extract
            resume_text = await download_and_extract(blob_url)

        from ..agents.jd_matcher import score_stage1

        stage1_result = score_stage1(
            resume_text=resume_text,
            job_description=payload["job_description"],
            job_title=payload.get("job_title"),
            match_threshold=payload.get("match_threshold"),
        )

        # Shape this for the API's Stage 1 callback handler (internal.controller.ts).
        # See body destructuring around `if (body.stage === 1)`.
        response = {
            "stage": 1,
            "application_id": payload["application_id"],
            "job_id": payload.get("job_id"),
            "tenant_db_name": payload.get("tenant_db_name"),
            "processing_uuid": payload.get("processing_uuid"),
            "screening_result": {
                "score": stage1_result["score"],
                "description": stage1_result["description"],
            },
            # Internal diagnostics (not consumed by the callback handler today)
            "_diagnostics": stage1_result["diagnostics"],
        }

        logger.info(f"Screening completed for {payload['application_id']}: score={stage1_result['score']}")
        return response
        
    except Exception as e:
        logger.error(f"Screening failed for {payload.get('application_id')}: {e}")
        raise


async def process_analysis(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Process a full analysis request (Stage 2).

    Transcribes the candidate's audio (Azure Speech), then runs all 6 agents
    over resume + transcript via the orchestrator.
    """
    start_time = time.time()

    # Payload is snake_case from analyze.py request.dict(); fall back to camelCase
    # only as a defensive shim for any legacy callers.
    processing_uuid = payload.get("processing_uuid") or payload.get("processingUuid", "")

    try:
        logger.info(f"Starting Stage 2 analysis for processing_uuid={processing_uuid}")

        # Step 1: get a transcript. Prefer Azure Speech on the audio blob; fall
        # back to whatever the caller passed in `transcript` (recruiter retrigger
        # path that has no fresh audio).
        audio_blob_url = payload.get("audio_blob_url") or payload.get("audioBlobUrl")
        transcript_text = ""
        if audio_blob_url:
            from .transcriber import transcribe_audio, TranscriptionError
            try:
                transcript_text = await transcribe_audio(audio_blob_url)
            except TranscriptionError as e:
                logger.error(f"Stage 2 transcription failed for {processing_uuid}: {e}")
                raise

        from ..utils.input_adapter import adapt_stage2_input
        adapted_input = adapt_stage2_input(payload)

        # If we got a real transcript from Speech, use it. Otherwise the adapter
        # may have built one from inline Q&A pairs (older bridge flow).
        if transcript_text:
            adapted_input["transcript_text"] = transcript_text
        elif audio_blob_url and not adapted_input.get("transcript_text"):
            raise ValueError(
                "Stage 2 audio transcription completed but returned no text"
            )
        elif not adapted_input.get("transcript_text"):
            # Neither audio nor inline transcript — bail cleanly instead of
            # crashing inside the orchestrator's load_payload (B1).
            raise ValueError(
                "Stage 2 request has no audio_blob_url and no transcript content"
            )

        # Step 2: get the resume text. Per LLD, parsed resume isn't persisted;
        # the AI pipeline downloads + parses the blob each Stage 2 run, same way
        # Stage 1 does. The adapter's resume builder is a fallback for legacy
        # callers that send non_sensitive_data inline.
        resume_blob_url = payload.get("resume_blob_url") or payload.get("resumeBlobUrl")
        resume_text = adapted_input.get("resume_text", "")
        if resume_blob_url:
            from ..utils.resume_parser import download_and_extract
            resume_text = await download_and_extract(resume_blob_url)
        if not resume_text or not resume_text.strip():
            raise ValueError(
                "Stage 2 request has no resume_blob_url and no inline resume content"
            )

        # PII compliance gap (tracked separately): transcript_text reaches the
        # third-party LLM agents unredacted. LLD says PII stripping happens at
        # the API layer before forwarding; not implemented yet. See
        # project_known_issues_followups.md (B6 / B14).

        from ..agents.orchestrator import run_pipeline
        result = await run_pipeline(
            resume_text=resume_text,
            transcript_text=adapted_input["transcript_text"],
            job_description=adapted_input["job_description"],
            application_id=adapted_input["processing_uuid"],
            candidate_self_assessment=adapted_input.get("candidate_self_assessment"),
            question_difficulty_map=adapted_input.get("question_difficulty_map"),
            stage=2,
        )

        result["callback_url"] = adapted_input.get("callback_url", "")
        result["tenant_id"] = adapted_input.get("tenant_id", "")
        result["job_id"] = adapted_input.get("job_id", "")

        elapsed_ms = int((time.time() - start_time) * 1000)
        logger.info(
            f"Stage 2 analysis completed for {processing_uuid}: "
            f"decision={result.get('gate_decision')}, "
            f"status={result.get('pipeline_status')}, "
            f"elapsed_ms={elapsed_ms}"
        )
        return result

    except Exception as e:
        logger.error(f"Stage 2 analysis failed for {processing_uuid}: {e}")
        raise
