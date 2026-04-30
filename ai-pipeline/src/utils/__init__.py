"""
Utility Functions

Common utilities for the AI pipeline.
"""
from .helpers import (
    remove_filler_words,
    normalize_whitespace,
    extract_candidate_turns,
    count_words,
    truncate_text,
    extract_json_from_text,
    safe_get,
    safe_float,
    safe_int,
    clamp,
    format_duration_ms,
    merge_dicts
)

from .preprocessor import (
    preprocess_candidate_data,
    normalize_text
)

from .blob_storage import (
    BlobStorageClient,
    get_blob_storage_client,
    CONTAINER_RESUMES,
    CONTAINER_AUDIO,
    CONTAINER_TRANSCRIPTS,
    CONTAINER_REPORTS
)

from .logger import (
    setup_logging,
    get_logger,
    LogContext,
    init_logging
)

__all__ = [
    # Helpers
    "remove_filler_words",
    "normalize_whitespace",
    "extract_candidate_turns",
    "count_words",
    "truncate_text",
    "extract_json_from_text",
    "safe_get",
    "safe_float",
    "safe_int",
    "clamp",
    "format_duration_ms",
    "merge_dicts",
    
    # Preprocessor
    "preprocess_candidate_data",
    "normalize_text",
    
    # Blob Storage
    "BlobStorageClient",
    "get_blob_storage_client",
    "CONTAINER_RESUMES",
    "CONTAINER_AUDIO",
    "CONTAINER_TRANSCRIPTS",
    "CONTAINER_REPORTS",
    
    # Logger
    "setup_logging",
    "get_logger",
    "LogContext",
    "init_logging"
]
