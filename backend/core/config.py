from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration centrale de DocAgent (chargée depuis .env)."""

    app_name: str = "DocAgent Multi-Agent API"
    gemini_api_key: str = ""
    openai_api_key: str = ""
    llm_model: str = "gemini-3.5-flash-lite"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def active_provider(self) -> str:
        if self.gemini_api_key.strip():
            return "gemini"
        if self.openai_api_key.strip():
            return "openai"
        return "local-nlp"


@lru_cache
def get_settings() -> Settings:
    return Settings()
