"""
Pulls a resume from a URL and turns it into plain text.

Used during Stage 1 screening — the API hands us a blob URL, we fetch it and
hand the text to the agents. PDF goes through PyMuPDF (fitz), DOCX goes through
python-docx. Anything else, we treat as a PDF by default since 99% of resumes are.
"""
from __future__ import annotations

import io
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)


async def download_resume(url: str, timeout_seconds: float = 30.0) -> bytes:
    # NOTE: For Azure blobs without public access, the URL must include a SAS token.
    # The API generates short-lived SAS URLs before queuing the job.
    async with httpx.AsyncClient(timeout=timeout_seconds) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        return resp.content


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    import fitz  # PyMuPDF — pip name is `pymupdf`, import name is `fitz`
    pages: list[str] = []
    with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
        for page in doc:
            pages.append(page.get_text("text"))
    return "\n".join(pages).strip()


def extract_text_from_docx(docx_bytes: bytes) -> str:
    from docx import Document
    doc = Document(io.BytesIO(docx_bytes))
    # Drop empty paragraphs to keep the output clean for the LLM
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip())


def extract_text(content: bytes, *, filename_hint: Optional[str] = None) -> str:
    # Use the filename when we have it; otherwise fall back to PDF.
    name = (filename_hint or "").lower()
    if name.endswith(".docx"):
        return extract_text_from_docx(content)
    return extract_text_from_pdf(content)


async def download_and_extract(url: str, *, filename_hint: Optional[str] = None) -> str:
    pdf_bytes = await download_resume(url)
    text = extract_text(pdf_bytes, filename_hint=filename_hint)
    if not text.strip():
        # Empty text usually means a scanned/image-only PDF — we don't OCR yet.
        raise ValueError("Extracted resume text is empty")
    logger.info(f"Extracted {len(text)} chars from resume at {url}")
    return text
