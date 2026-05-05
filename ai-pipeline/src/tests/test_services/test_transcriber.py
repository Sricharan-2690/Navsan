"""
Tests for audio transcription helpers.
"""

import wave

import pytest

from src.services.transcriber import TranscriptionError, _inspect_wav


def test_inspect_wav_rejects_empty_file(tmp_path):
    wav_path = tmp_path / "empty.wav"
    wav_path.write_bytes(b"")

    with pytest.raises(TranscriptionError, match="empty WAV"):
        _inspect_wav(wav_path)


def test_inspect_wav_rejects_header_only_wav(tmp_path):
    wav_path = tmp_path / "header-only.wav"
    with wave.open(str(wav_path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)

    with pytest.raises(TranscriptionError, match="empty WAV|no audio frames"):
        _inspect_wav(wav_path)


def test_inspect_wav_returns_audio_metadata(tmp_path):
    wav_path = tmp_path / "speech.wav"
    with wave.open(str(wav_path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(b"\x01\x00" * 1600)

    info = _inspect_wav(wav_path)

    assert info["size_kb"] > 0
    assert info["duration_seconds"] == pytest.approx(0.1)
    assert info["sample_rate"] == 16000
    assert info["channels"] == 1
