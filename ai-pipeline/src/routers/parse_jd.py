"""POST /parse-jd — turn a JD (pasted text or uploaded file) into structured fields.

Single LLM call; replaces the regex extractors on the frontend.
"""
from __future__ import annotations

import base64
import logging
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..agents.prompts import load_prompt
from ..llm.client import call_llm_with_json_response
from ..utils.resume_parser import extract_text

logger = logging.getLogger(__name__)
router = APIRouter()


class ParseJdRequest(BaseModel):
    text: Optional[str] = None
    file_b64: Optional[str] = None
    filename_hint: Optional[str] = None

    def model_post_init(self, __context):
        if not self.text and not self.file_b64:
            raise ValueError("Either text or file_b64 must be provided")


class ParseJdResponse(BaseModel):
    parsed: Dict[str, Any]
    metadata: Dict[str, Any]


@router.post("/parse-jd", response_model=ParseJdResponse)
async def parse_jd(request: ParseJdRequest) -> ParseJdResponse:
    if request.text:
        jd_text = request.text.strip()
    else:
        try:
            file_bytes = base64.b64decode(request.file_b64, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"file_b64 is not valid base64: {exc}")
        try:
            jd_text = extract_text(file_bytes, filename_hint=request.filename_hint).strip()
        except Exception as exc:
            logger.warning("JD extract failed: %s", exc)
            raise HTTPException(status_code=400, detail=f"Could not read uploaded file: {exc}")

    if len(jd_text) < 40:
        raise HTTPException(status_code=400, detail="JD content is too short to parse")
    if len(jd_text) > 50_000:
        raise HTTPException(status_code=400, detail="JD content exceeds 50000 character limit")

    system_prompt = load_prompt("jd_parser")
    user_prompt = f"Job description text:\n\n{jd_text}"

    try:
        parsed, metadata = await call_llm_with_json_response(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            model="claude-haiku-4-5-20251001",
            temperature=0.1,
            max_tokens=2000,
        )
    except Exception as exc:
        logger.error("JD parsing LLM call failed: %s", exc)
        raise HTTPException(status_code=502, detail=f"AI extraction failed: {exc}")

    return ParseJdResponse(parsed=parsed, metadata=metadata)
