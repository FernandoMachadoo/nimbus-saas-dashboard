import secrets

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import Role, User
from app.ratelimit import RateLimiter
from app.routers import auth
from tests.conftest import register

POSTGRES_URL = "postgresql://host.invalid/nimbus"


def login(client: TestClient, headers: dict[str, str] | None = None):
    return client.post(
        "/api/auth/login", json={"email": "ninguem@teste.com", "password": "errada123"}, headers=headers or {}
    )


def sign_up(client: TestClient, **overrides: str):
    payload = {"name": "Pessoa Teste", "email": "p@teste.com", "password": "senha-segura", **overrides}
    return client.post("/api/auth/register", json=payload)


def test_login_is_rate_limited(client: TestClient, settings: Settings) -> None:
    for _ in range(settings.login_rate_limit):
        assert login(client).status_code == 401

    blocked = login(client)

    assert blocked.status_code == 429
    assert 1 <= int(blocked.headers["Retry-After"]) <= settings.login_rate_window_seconds
    assert isinstance(blocked.json()["detail"], str)


def test_register_is_rate_limited(client: TestClient, settings: Settings) -> None:
    for index in range(settings.register_rate_limit):
        register(client, f"pessoa{index}@teste.com")

    blocked = sign_up(client)

    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_forwarded_header_is_ignored_without_trusted_proxy(client: TestClient, settings: Settings) -> None:
    for index in range(settings.login_rate_limit):
        login(client, {"X-Forwarded-For": f"10.0.0.{index}"})

    assert login(client, {"X-Forwarded-For": "10.0.1.1"}).status_code == 429


def test_trusted_proxy_uses_last_forwarded_address(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)
    for index in range(settings.login_rate_limit):
        login(client, {"X-Forwarded-For": f"10.0.0.{index}, 203.0.113.7"})

    assert login(client, {"X-Forwarded-For": "1.2.3.4, 203.0.113.7"}).status_code == 429
    assert login(client, {"X-Forwarded-For": "203.0.113.8"}).status_code == 401


def test_trusted_proxy_considers_every_forwarded_header_line(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)

    def attempt(spoofed: str, real: str):
        # Linha forjada pelo cliente seguida da linha acrescentada pelo proxy
        return client.post(
            "/api/auth/login",
            json={"email": "ninguem@teste.com", "password": "errada123"},
            headers=[("X-Forwarded-For", spoofed), ("X-Forwarded-For", real)],
        )

    for index in range(settings.login_rate_limit):
        assert attempt(f"10.0.0.{index}", "203.0.113.7").status_code == 401

    assert attempt("10.0.1.1", "203.0.113.7").status_code == 429
    assert attempt("10.0.1.1", "203.0.113.8").status_code == 401


def test_rate_limit_window_expires(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = [1000.0]
    monkeypatch.setattr("app.ratelimit.time.monotonic", lambda: clock[0])
    limiter = RateLimiter()

    assert limiter.hit("a", 1, 60) is None
    assert limiter.hit("a", 1, 60) == 60
    clock[0] += 61
    assert limiter.hit("a", 1, 60) is None


def test_rate_limiter_memory_is_bounded() -> None:
    limiter = RateLimiter(max_keys=3)
    for index in range(10):
        limiter.hit(str(index), 5, 60)

    assert len(limiter._hits) == 3


@pytest.mark.parametrize("secret", ["change-me-in-production", "troque-este-valor", "curto", "a" * 64])
def test_weak_jwt_secret_prevents_boot_outside_sqlite(secret: str) -> None:
    with pytest.raises(ValidationError) as error:
        Settings(database_url=POSTGRES_URL, jwt_secret=secret)

    assert "JWT_SECRET" in str(error.value)
    assert "host.invalid" not in str(error.value)


def test_strong_secret_is_accepted_outside_sqlite() -> None:
    Settings(database_url=POSTGRES_URL, jwt_secret=secrets.token_urlsafe(48))


def test_weak_secret_is_tolerated_on_sqlite() -> None:
    Settings(database_url="sqlite://", jwt_secret="curto")


@pytest.mark.parametrize(("url", "expected"), [("sqlite://", True), (POSTGRES_URL, False)])
def test_first_user_admin_default_depends_on_database(url: str, expected: bool) -> None:
    config = Settings(database_url=url, jwt_secret=secrets.token_urlsafe(48), first_user_admin=None)

    assert config.first_user_becomes_admin is expected


def test_first_user_is_member_when_bootstrap_is_disabled(
    client: TestClient, db: Session, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "first_user_admin", False)
    register(client, "primeiro@teste.com")

    assert db.query(User).one().role == Role.member


@pytest.mark.parametrize("name", ["   ", " a ", ""])
def test_blank_name_is_rejected(client: TestClient, name: str) -> None:
    assert sign_up(client, name=name).status_code == 422


def test_name_and_company_are_trimmed(client: TestClient, db: Session) -> None:
    assert sign_up(client, name="  Maria Lima  ", company="   ").status_code == 201

    user = db.query(User).one()
    assert (user.name, user.company) == ("Maria Lima", None)


@pytest.mark.parametrize("password", ["a" * 73, "á" * 37])
def test_password_longer_than_bcrypt_limit_is_rejected(client: TestClient, password: str) -> None:
    assert sign_up(client, password=password).status_code == 422


def test_password_at_bcrypt_limit_works_and_longer_login_fails(client: TestClient) -> None:
    register(client, "limite@teste.com", password="a" * 72)

    ok = client.post("/api/auth/login", json={"email": "limite@teste.com", "password": "a" * 72})
    longer = client.post("/api/auth/login", json={"email": "limite@teste.com", "password": "a" * 73})

    assert (ok.status_code, longer.status_code) == (200, 401)


def test_concurrent_duplicate_register_returns_conflict(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    original = auth.hash_password

    def insert_rival_first(password: str) -> str:
        # Simula outro cadastro gravado entre a checagem de duplicidade e o commit
        db.add(User(name="Rival", email="p@teste.com", password_hash="x"))
        db.commit()
        return original(password)

    monkeypatch.setattr(auth, "hash_password", insert_rival_first)

    response = sign_up(client)

    assert response.status_code == 409
    assert db.query(User).count() == 1


@pytest.mark.parametrize("path", ["/health", "/api/meta", "/api/auth/me", "/nao-existe"])
def test_security_headers_are_present(client: TestClient, path: str) -> None:
    headers = client.get(path).headers

    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert headers["Referrer-Policy"] == "no-referrer"
    assert "max-age" in headers["Strict-Transport-Security"]
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]


def test_docs_are_not_blocked_by_content_security_policy(client: TestClient) -> None:
    assert "Content-Security-Policy" not in client.get("/docs").headers
