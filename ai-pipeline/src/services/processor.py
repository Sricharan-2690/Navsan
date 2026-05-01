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
    start_time = time.time()
    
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

        from ..agents.orchestrator import run_pipeline

        # Stage 1 has no audio. stage=1 makes the orchestrator stop after Tier 1
        # so we don't burn LLM tokens on an empty transcript.
        result = await run_pipeline(
            resume_text=resume_text,
            transcript_text="",
            job_description=payload["job_description"],
            application_id=payload["application_id"],
            stage=1,
        )
        
        # Extract gate decision
        gate_decision = result.get("gate_decision", "skip_llm")
        jd_match = result.get("jd_match_result", {})
        risk_result = result.get("risk_result", {})

        # The match_score from the orchestrator is on a 0..1 scale.
        # The API expects an integer 0..100 in screening_result.score.
        # Clamp defensively in case the orchestrator ever returns out-of-range values.
        raw_score = jd_match.get("match_score", 0.0) or 0.0
        if raw_score > 1.5:
            logger.warning("match_score=%s looks like 0..100 already; not multiplying", raw_score)
            match_score_pct = max(0, min(100, int(round(raw_score))))
        else:
            match_score_pct = max(0, min(100, int(round(raw_score * 100))))

        # Build a human-readable gap summary. Missing skills are the primary
        # signal; matched skills add context for the recruiter / rejection email.
        missing = jd_match.get("missing_required", []) or []
        matched = jd_match.get("matched_required", []) or []
        if missing:
            gap_summary = f"Missing: {', '.join(missing[:5])}."
        else:
            gap_summary = "No major gaps identified."
        if matched:
            gap_summary += f" Matched {len(matched)} required skill(s)."

        # Shape this for the API's Stage 1 callback handler (internal.controller.ts).
        # See body destructuring around `if (body.stage === 1)`.
        response = {
            "stage": 1,
            "application_id": payload["application_id"],
            "job_id": payload.get("job_id"),
            "tenant_db_name": payload.get("tenant_db_name"),
            "processing_uuid": payload.get("processing_uuid"),
            "screening_result": {
                "score": match_score_pct,
                "description": gap_summary,
            },
            # Internal diagnostics (not consumed by the callback handler today)
            "_diagnostics": {
                "gate_decision": "proceed" if gate_decision == "run_llm" else "reject",
                "gate_reason": _get_gate_reason(gate_decision, jd_match, risk_result),
                "risk_score": risk_result.get("risk_score", 0.0),
                "matched_skills": jd_match.get("matched_required", []),
                "missing_skills": jd_match.get("missing_required", []),
                "processing_time_ms": int((time.time() - start_time) * 1000),
            },
        }

        logger.info(f"Screening completed for {payload['application_id']}: score={match_score_pct}")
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


def _get_gate_reason(gate_decision: str, jd_match: Dict[str, Any], risk_result: Dict[str, Any]) -> str:
    """Generate human-readable gate decision reason."""
    if gate_decision == "run_llm":
        return "Candidate meets initial screening criteria"
    
    match_score = jd_match.get("match_score", 0.0)
    risk_score = risk_result.get("risk_score", 0.0)
    missing_skills = jd_match.get("missing_required", [])
    
    reasons = []
    
    if match_score < 0.55:
        reasons.append(f"Low skill match score ({match_score:.2f})")
    
    if risk_score > 0.15:
        reasons.append(f"High risk score ({risk_score:.2f})")
    
    if missing_skills:
        reasons.append(f"Missing critical skills: {', '.join(missing_skills[:3])}")
    
    return "; ".join(reasons) if reasons else "Does not meet screening criteria"