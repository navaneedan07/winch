"""Application settings loaded from environment variables or ``.env``."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration supporting local SQLite/offline execution and GCP migration."""

    app_name: str = "WINCH Contextual Risk Engine (PoC)"
    environment: str = "poc"

    # SQLite locally by default; swap to Cloud SQL PostgreSQL URL via DATABASE_URL
    database_url: str = "sqlite:///./winch_poc.db"

    # Google AI / Vertex AI config
    ai_provider: str = "vertex"  # "vertex" | "aistudio"
    gcp_project_id: str = ""
    vertex_location: str = "global"
    gemini_api_key: str = ""

    vertex_gemma_model: str = "google/gemma-4-26b-a4b-it-maas"
    vertex_fallback_model: str = "gemini-2.5-flash"
    aistudio_gemma_model: str = "gemma-4-26b-a4b-it"
    aistudio_fallback_model: str = "gemini-2.5-flash"

    # Google Cloud Pub/Sub (optional async publishing)
    pubsub_enabled: bool = False
    pubsub_topic_id: str = "winch-risk-events"

    # Authentication, RBAC & CORS
    jwt_secret: str = "winch-poc-dev-secret-change-in-gcp-secret-manager"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720
    auth_enforce_strict: bool = False
    cors_origins: str = "*"
    gcp_identity_project_id: str = ""

    # Android Companion APK distribution
    apk_download_path: str = "assets/winch-companion-poc.apk"
    gcp_apk_public_url: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
