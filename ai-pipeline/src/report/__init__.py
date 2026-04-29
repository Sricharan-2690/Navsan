"""
Report Module

Report assembly and score calculation utilities.
"""
from .report_assembler import assemble_final_report, generate_summary
from .score_calculator import (
    calculate_overall_score,
    validate_score_breakdown,
    clamp_score,
    safe_score
)

__all__ = [
    "assemble_final_report",
    "generate_summary",
    "calculate_overall_score",
    "validate_score_breakdown",
    "clamp_score",
    "safe_score"
]
