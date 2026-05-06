"""Tests for LLM client model resolution."""

import pytest

from src.llm.client import get_llm_model_for_agent


@pytest.mark.parametrize(
    "agent_name, expected_substring",
    [
        ("consistency_checker", "haiku"),
        ("depth_analyzer", "haiku"),
        ("risk_analyzer", "sonnet"),
        ("career_progression", "sonnet"),
        ("skills_assessor", "sonnet"),
    ],
)
def test_known_agents_resolve_to_configured_tier(agent_name, expected_substring):
    model = get_llm_model_for_agent(agent_name)
    assert expected_substring in model.lower(), (
        f"{agent_name} resolved to {model}, expected a {expected_substring} model"
    )


def test_unknown_agent_raises():
    with pytest.raises(ValueError, match="unknown agent_name"):
        get_llm_model_for_agent("does_not_exist")


def test_env_override_takes_effect(monkeypatch):
    import sys
    settings_module = sys.modules["src.config.settings"]
    monkeypatch.setenv("CONSISTENCY_CHECKER_MODEL", "claude-opus-4-7")
    settings_module.settings = settings_module.Settings()
    try:
        assert get_llm_model_for_agent("consistency_checker") == "claude-opus-4-7"
    finally:
        monkeypatch.delenv("CONSISTENCY_CHECKER_MODEL", raising=False)
        settings_module.settings = settings_module.Settings()
