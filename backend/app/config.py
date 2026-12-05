from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_SECRET_LENGTH = 32
PLACEHOLDER_MARKERS = ("change-me", "changeme", "troque")


class Settings(BaseSettings):
    # hide_input_in_errors: um erro de configuração não pode despejar segredos no log
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    app_name: str = "Nimbus API"
    database_url: str = "sqlite:///./nimbus.db"
    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60 * 8
    # Lista separada por vírgula, ex: "http://localhost:5175,https://nimbus.vercel.app"
    cors_origins: str = "http://localhost:5175"
    # Demonstração pública: somente leitura, cadastro fechado e seed automático no boot
    demo_mode: bool = False
    # Sem valor definido, só vale em SQLite (dev): em produção ninguém vira admin por chegar primeiro
    first_user_admin: bool | None = None
    login_rate_limit: int = Field(default=10, ge=1)
    login_rate_window_seconds: int = Field(default=60, ge=1)
    register_rate_limit: int = Field(default=5, ge=1)
    register_rate_window_seconds: int = Field(default=3600, ge=1)
    # Quantos proxies reversos confiáveis acrescentam ao X-Forwarded-For (0 = ignora o header)
    trusted_proxy_hops: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def reject_weak_secret(self) -> "Settings":
        if not self.is_sqlite and _is_weak_secret(self.jwt_secret):
            raise ValueError(
                f"JWT_SECRET fraco ou padrão: defina um valor aleatório com pelo menos {MIN_SECRET_LENGTH} caracteres"
            )
        return self

    @property
    def sqlalchemy_url(self) -> str:
        # Neon/Render entregam "postgres://", o SQLAlchemy 2 exige "postgresql://"
        if self.database_url.startswith("postgres://"):
            return self.database_url.replace("postgres://", "postgresql://", 1)
        return self.database_url

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def first_user_becomes_admin(self) -> bool:
        return self.is_sqlite if self.first_user_admin is None else self.first_user_admin

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


def _is_weak_secret(secret: str) -> bool:
    lowered = secret.lower()
    return (
        len(secret) < MIN_SECRET_LENGTH
        or len(set(secret)) < 8
        or any(marker in lowered for marker in PLACEHOLDER_MARKERS)
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
