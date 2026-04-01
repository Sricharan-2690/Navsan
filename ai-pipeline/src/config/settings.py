from pydantic import SecretStr
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # LLM
    ANTHROPIC_API_KEY: SecretStr = SecretStr("")
    AZURE_OPENAI_API_KEY: SecretStr = SecretStr("")
    AZURE_OPENAI_ENDPOINT: str = ""
    LLM_PRIMARY_PROVIDER: str = "anthropic"
    LLM_FALLBACK_PROVIDER: str = "azure_openai"
    LLM_MODEL_PRIMARY: str = "claude-sonnet-4-20250514"
    LLM_MODEL_FALLBACK: str = "gpt-4o"

    # Azure Speech
    AZURE_SPEECH_KEY: SecretStr = SecretStr("")
    AZURE_SPEECH_REGION: str = "centralindia"

    # Azure Blob
    AZURE_STORAGE_ACCOUNT: str = ""
    AZURE_STORAGE_KEY: SecretStr = SecretStr("")
    AZURE_STORAGE_CONTAINER: str = "talentbridge"

    # Database
    MASTER_DB_HOST: str = "localhost"
    MASTER_DB_PORT: int = 5432
    MASTER_DB_NAME: str = "talentbridge_master"
    MASTER_DB_USER: str = ""
    MASTER_DB_PASSWORD: SecretStr = SecretStr("")

    # Application
    LOG_LEVEL: str = "info"

    class Config:
        env_file = ".env"


settings = Settings()
