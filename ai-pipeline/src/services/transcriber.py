"""
Audio Transcription Service

Downloads an audio blob (via SAS-signed URL), transcodes it to WAV using ffmpeg,
and transcribes the WAV with Azure Speech Services. Wraps the synchronous Speech
SDK in asyncio.to_thread so the FastAPI background task isn't blocked.

Browsers record interview audio as WebM/Opus (Chrome) or MP4/AAC (Safari); we
accept whatever the API stored and normalize to 16 kHz mono PCM WAV before
handing it to the Speech SDK. ffmpeg is the runtime dependency — see Dockerfile.
"""

from __future__ import annotations

import asyncio
import logging
import os
import shutil
import subprocess
import tempfile
import threading
import wave
from pathlib import Path
from typing import List, Optional
from urllib.parse import urlparse

import httpx

logger = logging.getLogger(__name__)


class TranscriptionError(RuntimeError):
    """Raised when audio download, transcoding, or recognition fails."""


# Lazy-load the SDK; importing it adds ~1s to cold start.
_speechsdk = None


def _load_sdk():
    global _speechsdk
    if _speechsdk is None:
        import azure.cognitiveservices.speech as speechsdk
        _speechsdk = speechsdk
    return _speechsdk


def verify_runtime() -> None:
    """
    Boot-time check so a misconfigured container fails loudly at startup
    instead of on the first audio job. Logs warnings for missing pieces.
    Call from the FastAPI startup hook.
    """
    from ..config.settings import settings

    if shutil.which("ffmpeg") is None:
        logger.error(
            "transcriber: ffmpeg not on PATH — Stage 2 audio jobs will fail. "
            "Install via the Dockerfile (apt-get install -y ffmpeg) or `brew install ffmpeg` for local dev."
        )
    if not settings.azure_speech_key or not settings.azure_speech_region:
        logger.warning(
            "transcriber: Azure Speech credentials not set "
            "(AZURE_SPEECH_KEY / AZURE_SPEECH_REGION) — Stage 2 audio jobs will fail."
        )
    try:
        _load_sdk()
    except Exception as e:
        logger.error(f"transcriber: Speech SDK import failed: {e}")


async def transcribe_audio(
    blob_url: str,
    *,
    language: str = "en-US",
    timeout_seconds: Optional[int] = None,
) -> str:
    """
    Download a SAS-signed audio blob and return the recognized transcript.

    Returns an empty string for silent audio. Raises TranscriptionError on
    download, transcoding, or recognition failure (caller decides retry vs fail).
    """
    from ..config.settings import settings

    if not settings.azure_speech_key or not settings.azure_speech_region:
        raise TranscriptionError(
            "Azure Speech is not configured (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION)"
        )

    if shutil.which("ffmpeg") is None:
        raise TranscriptionError(
            "ffmpeg binary not found on PATH — required for audio transcoding"
        )

    timeout = timeout_seconds or settings.speech_transcription_timeout_seconds

    src_path = await _download_to_tempfile(blob_url)
    wav_path: Optional[Path] = None
    try:
        wav_path = await asyncio.to_thread(_transcode_to_wav, src_path)
        wav_info = await asyncio.to_thread(_inspect_wav, wav_path)
        logger.info(
            "transcribe_audio: transcoded wav (%d KB, %.2fs, %d Hz, %d channel%s)",
            wav_info["size_kb"],
            wav_info["duration_seconds"],
            wav_info["sample_rate"],
            wav_info["channels"],
            "" if wav_info["channels"] == 1 else "s",
        )
        transcript = await asyncio.to_thread(
            _recognize_continuous,
            audio_path=wav_path,
            speech_key=settings.azure_speech_key,
            speech_region=settings.azure_speech_region,
            language=language,
            timeout_seconds=timeout,
        )
        logger.info("transcribe_audio: completed (chars=%d)", len(transcript))
        return transcript
    finally:
        for p in (src_path, wav_path):
            if p is not None:
                try:
                    p.unlink(missing_ok=True)
                except OSError:
                    logger.debug("transcribe_audio: temp file %s already gone", p)


def _suffix_from_url(url: str) -> str:
    """Best-effort suffix extraction so ffmpeg has a format hint when needed."""
    path = urlparse(url).path
    _, ext = os.path.splitext(path)
    if not ext or len(ext) > 6:
        return ".bin"
    return ext


async def _download_to_tempfile(url: str) -> Path:
    """Stream the audio bytes to a NamedTemporaryFile and return the path."""
    suffix = _suffix_from_url(url)
    tmp = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
    tmp.close()
    path = Path(tmp.name)

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(60.0)) as client:
            async with client.stream("GET", url) as resp:
                if resp.status_code >= 400:
                    raise TranscriptionError(
                        f"Audio download failed with status {resp.status_code}"
                    )
                with path.open("wb") as f:
                    async for chunk in resp.aiter_bytes(64 * 1024):
                        f.write(chunk)
    except (httpx.HTTPError, TranscriptionError):
        path.unlink(missing_ok=True)
        raise
    except Exception:
        path.unlink(missing_ok=True)
        raise

    size_kb = path.stat().st_size // 1024
    logger.info("transcribe_audio: downloaded audio (%d KB) to %s", size_kb, path)
    return path


def _transcode_to_wav(src_path: Path) -> Path:
    """
    Transcode any ffmpeg-readable audio to 16 kHz mono PCM WAV (Speech SDK's
    preferred format). ffmpeg auto-detects the input container.
    """
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    dest = Path(tmp.name)

    cmd = [
        "ffmpeg",
        "-y",                        # overwrite the empty tempfile
        "-hide_banner",
        "-loglevel", "error",
        "-i", str(src_path),
        "-ar", "16000",              # 16 kHz sample rate
        "-ac", "1",                  # mono
        "-c:a", "pcm_s16le",         # signed 16-bit little-endian PCM
        "-f", "wav",
        str(dest),
    ]

    try:
        proc = subprocess.run(cmd, capture_output=True, timeout=120)
    except subprocess.TimeoutExpired:
        dest.unlink(missing_ok=True)
        raise TranscriptionError("ffmpeg transcoding timed out (>120s)")

    if proc.returncode != 0:
        dest.unlink(missing_ok=True)
        stderr = proc.stderr.decode("utf-8", errors="replace").strip()[:500]
        raise TranscriptionError(f"ffmpeg transcoding failed: {stderr}")

    return dest


def _inspect_wav(wav_path: Path) -> dict:
    """
    Verify ffmpeg produced a readable WAV with audio frames.

    Some stripped-down ffmpeg builds can exit successfully for WebM/Opus input
    while leaving behind an empty or header-only WAV. Catch that here so Stage 2
    fails with a transcription-runtime error instead of a misleading chars=0.
    """
    size_bytes = wav_path.stat().st_size
    if size_bytes <= 44:
        raise TranscriptionError(
            f"ffmpeg produced an empty WAV ({size_bytes} bytes); "
            "check WebM/Opus codec support in the runtime image"
        )

    try:
        with wave.open(str(wav_path), "rb") as wav:
            frame_count = wav.getnframes()
            sample_rate = wav.getframerate()
            channels = wav.getnchannels()
    except wave.Error as e:
        raise TranscriptionError(f"ffmpeg produced an unreadable WAV: {e}") from e

    if frame_count <= 0 or sample_rate <= 0:
        raise TranscriptionError(
            "ffmpeg produced a WAV with no audio frames; "
            "check WebM/Opus codec support in the runtime image"
        )

    return {
        "size_kb": size_bytes // 1024,
        "duration_seconds": frame_count / sample_rate,
        "sample_rate": sample_rate,
        "channels": channels,
    }


def _recognize_continuous(
    *,
    audio_path: Path,
    speech_key: str,
    speech_region: str,
    language: str,
    timeout_seconds: int,
) -> str:
    """
    Run continuous recognition synchronously.

    Continuous mode (vs single_shot) is required because single_shot stops at
    the first silence — interviews have plenty of pauses we don't want to treat
    as end-of-stream.
    """
    sdk = _load_sdk()

    speech_config = sdk.SpeechConfig(subscription=speech_key, region=speech_region)
    speech_config.speech_recognition_language = language

    audio_config = sdk.audio.AudioConfig(filename=str(audio_path))
    recognizer = sdk.SpeechRecognizer(
        speech_config=speech_config,
        audio_config=audio_config,
    )

    parts: List[str] = []
    done = threading.Event()
    cancel_error: List[str] = []

    def on_recognized(evt):
        if evt.result.reason == sdk.ResultReason.RecognizedSpeech and evt.result.text:
            parts.append(evt.result.text)

    def on_canceled(evt):
        if evt.reason == sdk.CancellationReason.Error:
            cancel_error.append(evt.error_details or "unknown speech error")
        done.set()

    def on_session_stopped(_evt):
        done.set()

    recognizer.recognized.connect(on_recognized)
    recognizer.canceled.connect(on_canceled)
    recognizer.session_stopped.connect(on_session_stopped)

    recognizer.start_continuous_recognition()
    finished = done.wait(timeout=timeout_seconds)

    # Async-stop returns a Future-like that we wait on, so any in-flight
    # recognized chunk is delivered before we return.
    recognizer.stop_continuous_recognition_async().get()

    if not finished:
        raise TranscriptionError(
            f"Transcription exceeded timeout ({timeout_seconds}s)"
        )
    if cancel_error:
        raise TranscriptionError(f"Speech SDK error: {cancel_error[0]}")

    return " ".join(parts).strip()
