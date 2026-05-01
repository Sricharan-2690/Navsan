"""
Application Settings

Configuration management using pydantic-settings.
"""
import os
from typing import Optional
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables.
    """
    
    # Application
    app_name: str = "AI Resume Screening Pipeline"
    environment: str = Field(default="development", env="ENVIRONMENT")
    log_level: str = Field(default="INFO", env="LOG_LEVEL")
    
    # Database
    database_url: Optional[str] = Field(default=None, env="DATABASE_URL")
    
    # LLM Configuration
    anthropic_api_key: Optional[str] = Field(default=None, env="ANTHROPIC_API_KEY")
    openai_api_key: Optional[str] = Field(default=None, env="OPENAI_API_KEY")
    azure_openai_api_key: Optional[str] = Field(default=None, env="AZURE_OPENAI_API_KEY")
    azure_openai_endpoint: Optional[str] = Field(default=None, env="AZURE_OPENAI_ENDPOINT")
    
    # Provider configuration
    default_provider: str = Field(default="anthropic", env="DEFAULT_PROVIDER")
    
    # Gate thresholds
    gate_clear_reject_threshold: float = Field(default=0.30, env="GATE_CLEAR_REJECT_THRESHOLD")
    gate_high_risk_threshold: float = Field(default=0.55, env="GATE_HIGH_RISK_THRESHOLD")
    
    # Agent-specific LLM configuration
    agent_1_provider: str = Field(default="anthropic", env="AGENT_1_PROVIDER")
    agent_1_model: str = Field(default="claude-sonnet-4-6", env="AGENT_1_MODEL")
    
    agent_2_provider: str = Field(default="anthropic", env="AGENT_2_PROVIDER")
    agent_2_model: str = Field(default="claude-haiku-4-5-20251001", env="AGENT_2_MODEL")
    
    agent_3_provider: str = Field(default="anthropic", env="AGENT_3_PROVIDER")
    agent_3_model: str = Field(default="claude-haiku-4-5-20251001", env="AGENT_3_MODEL")
    
    agent_4_provider: str = Field(default="anthropic", env="AGENT_4_PROVIDER")
    agent_4_model: str = Field(default="claude-sonnet-4-6", env="AGENT_4_MODEL")
    
    agent_5_provider: str = Field(default="anthropic", env="AGENT_5_PROVIDER")
    agent_5_model: str = Field(default="claude-sonnet-4-6", env="AGENT_5_MODEL")
    
    # Azure Services
    azure_storage_connection_string: Optional[str] = Field(
        default=None,
        env="AZURE_STORAGE_CONNECTION_STRING"
    )
    azure_speech_key: Optional[str] = Field(default=None, env="AZURE_SPEECH_KEY")
    azure_speech_region: Optional[str] = Field(default="centralindia", env="AZURE_SPEECH_REGION")
    # Cap for a single transcription job. Long interviews can run 30+ min and
    # Speech recognition wall time roughly tracks audio length, so default to
    # 40 min (2400s) for headroom. We still cancel cleanly on timeout.
    speech_transcription_timeout_seconds: int = Field(default=2400, env="SPEECH_TRANSCRIPTION_TIMEOUT_SECONDS")
    
    # Redis (for caching)
    redis_url: Optional[str] = Field(default=None, env="REDIS_URL")
    
    # Processing limits
    max_concurrent_evaluations: int = Field(default=10, env="MAX_CONCURRENT_EVALUATIONS")
    llm_timeout_seconds: int = Field(default=120, env="LLM_TIMEOUT_SECONDS")
    max_retries: int = Field(default=3, env="MAX_RETRIES")
    
    # Callback settings (NEW - for async processing)
    callback_url: str = Field(
        default="http://localhost:3000/api/v1/internal/callback",
        env="CALLBACK_URL"
    )
    callback_shared_secret: str = Field(default="", env="CALLBACK_SHARED_SECRET")
    callback_timeout: int = Field(default=30, env="CALLBACK_TIMEOUT")
    callback_max_retries: int = Field(default=3, env="CALLBACK_MAX_RETRIES")
    
    # Task processing settings (NEW)
    max_concurrent_tasks: int = Field(default=10, env="MAX_CONCURRENT_TASKS")
    task_cleanup_interval: int = Field(default=3600, env="TASK_CLEANUP_INTERVAL")
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False
        # Other env keys (e.g. PORT, AGENT_*_PROVIDER overrides) live in the same
        # .env file. Don't blow up on them — just ignore what we don't model here.
        extra = "ignore"


# Global settings instance
settings = Settings()
