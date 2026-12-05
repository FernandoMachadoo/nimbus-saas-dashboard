import os
import secrets
from collections.abc import Generator

# Antes de importar a aplicação: os testes não podem depender de um .env local nem tocar em banco real
os.environ.update(
    DATABASE_URL="sqlite://",
    JWT_SECRET=secrets.token_urlsafe(48),
    DEMO_MODE="false",
    FIRST_USER_ADMIN="true",
    TRUSTED_PROXY_HOPS="0",
    LOGIN_RATE_LIMIT="10",
    LOGIN_RATE_WINDOW_SECONDS="60",
    REGISTER_RATE_LIMIT="5",
    REGISTER_RATE_WINDOW_SECONDS="3600",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import Engine, create_engine, make_url  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.config import Settings, get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.ratelimit import limiter  # noqa: E402


@pytest.fixture(autouse=True)
def reset_rate_limit() -> None:
    limiter.reset()


@pytest.fixture
def settings() -> Settings:
    return get_settings()


@pytest.fixture
def demo_mode(monkeypatch: pytest.MonkeyPatch, settings: Settings) -> None:
    monkeypatch.setattr(settings, "demo_mode", True)


def create_test_engine() -> Engine:
    """SQLite em memória; o CI define TEST_DATABASE_URL para rodar a suíte também no Postgres."""
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        return create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    # A suíte apaga as tabelas a cada teste: só aceita um banco local e descartável
    if make_url(url).host not in {"localhost", "127.0.0.1"}:
        raise RuntimeError("TEST_DATABASE_URL precisa apontar para um Postgres local descartável")
    return create_engine(url)


@pytest.fixture
def db() -> Generator[Session, None, None]:
    engine = create_test_engine()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def client(db: Session) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def register(client: TestClient, email: str, password: str = "senha-segura") -> dict[str, str]:
    response = client.post(
        "/api/auth/register", json={"name": "Pessoa Teste", "email": email, "password": password}
    )
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
