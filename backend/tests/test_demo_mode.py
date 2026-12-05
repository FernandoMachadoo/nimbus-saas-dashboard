from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app import main, seed
from app.config import Settings
from app.models import Role, Subscription, User
from app.security import hash_password, verify_password
from tests.conftest import register


def count_users(db: Session) -> int:
    return db.scalar(select(func.count(User.id)))


def demo_headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": seed.DEMO_EMAIL, "password": seed.DEMO_PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_meta_reports_open_registration_by_default(client: TestClient) -> None:
    assert client.get("/api/meta").json() == {"demo_mode": False, "registration_open": True}


@pytest.mark.usefixtures("demo_mode")
def test_meta_reports_demo_mode(client: TestClient) -> None:
    assert client.get("/api/meta").json() == {"demo_mode": True, "registration_open": False}


@pytest.mark.usefixtures("demo_mode")
@pytest.mark.parametrize("payload", [{"name": "Visitante", "email": "v@teste.com", "password": "senha-segura"}, {}])
def test_demo_mode_closes_registration(client: TestClient, db: Session, payload: dict) -> None:
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 403
    assert "demonstração" in response.json()["detail"]
    assert count_users(db) == 0


@pytest.mark.usefixtures("demo_mode")
def test_demo_mode_blocks_user_changes_but_allows_reading(client: TestClient, db: Session) -> None:
    seed.seed_database(db)
    admin = demo_headers(client)
    target = db.scalar(select(User).where(User.role == Role.member, User.is_active.is_(True)).limit(1))
    total = count_users(db)

    patched = client.patch(f"/api/users/{target.id}", json={"role": "admin"}, headers=admin)
    deleted = client.delete(f"/api/users/{target.id}", headers=admin)

    assert patched.status_code == deleted.status_code == 403
    assert "somente leitura" in patched.json()["detail"]
    assert "somente leitura" in deleted.json()["detail"]
    db.refresh(target)
    assert target.role == Role.member
    assert count_users(db) == total
    assert client.get(f"/api/users/{target.id}", headers=admin).status_code == 200


@pytest.mark.usefixtures("demo_mode")
def test_demo_mode_still_requires_authentication_for_changes(client: TestClient) -> None:
    assert client.delete("/api/users/1").status_code == 401


def test_changes_work_outside_demo_mode(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    member = register(client, "membro@teste.com")
    member_id = client.get("/api/auth/me", headers=member).json()["id"]

    assert client.patch(f"/api/users/{member_id}", json={"role": "admin"}, headers=admin).status_code == 200
    assert client.delete(f"/api/users/{member_id}", headers=admin).status_code == 204


def test_seed_gives_customers_a_non_public_password(db: Session) -> None:
    seed.seed_database(db)
    demo = db.scalar(select(User).where(User.email == seed.DEMO_EMAIL))
    customers = db.scalars(select(User).where(User.id != demo.id)).all()

    assert len(customers) == seed.CUSTOMERS
    assert verify_password(seed.DEMO_PASSWORD, demo.password_hash)
    assert not verify_password(seed.DEMO_PASSWORD, customers[0].password_hash)


def test_demo_seed_fills_empty_database_once(db: Session) -> None:
    assert seed.ensure_demo_data(db) is True
    ids = set(db.scalars(select(User.id)))

    assert seed.ensure_demo_data(db) is False
    assert set(db.scalars(select(User.id))) == ids
    assert len(ids) == seed.CUSTOMERS + 1


def test_demo_seed_refreshes_stale_data(db: Session) -> None:
    seed.seed_database(db)
    for sub in db.scalars(select(Subscription)):
        sub.started_at -= timedelta(days=30)
    db.commit()

    assert seed.ensure_demo_data(db) is True
    assert seed.ensure_demo_data(db) is False


@pytest.mark.parametrize("damage", ["demo_inactive", "extra_admin", "public_customer_password"])
def test_demo_seed_repairs_tampered_or_legacy_data(db: Session, damage: str) -> None:
    seed.seed_database(db)
    demo = db.scalar(select(User).where(User.email == seed.DEMO_EMAIL))
    if damage == "demo_inactive":
        demo.is_active = False
    elif damage == "extra_admin":
        db.scalar(select(User).where(User.id != demo.id).limit(1)).role = Role.admin
    else:
        public_hash = hash_password(seed.DEMO_PASSWORD)
        for user in db.scalars(select(User).where(User.id != demo.id)):
            user.password_hash = public_hash
    db.commit()

    assert seed.ensure_demo_data(db) is True
    assert seed.ensure_demo_data(db) is False


@pytest.mark.parametrize("with_demo_data", [False, True])
def test_demo_boot_aborts_on_foreign_accounts_without_deleting(
    client: TestClient, db: Session, settings: Settings, monkeypatch: pytest.MonkeyPatch, with_demo_data: bool
) -> None:
    if with_demo_data:
        seed.seed_database(db)
    register(client, "pessoa@teste.com")
    emails = set(db.scalars(select(User.email)))
    monkeypatch.setattr(settings, "demo_mode", True)
    monkeypatch.setattr(main, "SessionLocal", sessionmaker(bind=db.get_bind()))

    with pytest.raises(seed.ForeignAccountsError) as error, TestClient(main.app):
        pytest.fail("a aplicação não deveria subir")

    assert "python -m app.seed --force" in str(error.value)
    assert "banco novo" in str(error.value)
    assert "pessoa@teste.com" not in str(error.value)
    assert set(db.scalars(select(User.email))) == emails


def test_demo_seed_tolerates_concurrent_seed(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    original = seed.seed_database

    def lose_the_race(session: Session) -> None:
        # A outra instância grava primeiro; o commit desta colide no e-mail único
        original(session)
        raise IntegrityError("INSERT INTO users", {}, Exception("unique"))

    monkeypatch.setattr(seed, "seed_database", lose_the_race)

    assert seed.ensure_demo_data(db) is False
    assert count_users(db) == seed.CUSTOMERS + 1


def test_demo_seed_propagates_integrity_error_without_valid_data(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    def broken_seed(session: Session) -> None:
        raise IntegrityError("INSERT INTO users", {}, Exception("unique"))

    monkeypatch.setattr(seed, "seed_database", broken_seed)

    with pytest.raises(IntegrityError):
        seed.ensure_demo_data(db)


@pytest.mark.parametrize("enabled", [True, False])
def test_boot_seeds_only_in_demo_mode(monkeypatch: pytest.MonkeyPatch, settings: Settings, enabled: bool) -> None:
    calls: list[Session] = []
    monkeypatch.setattr(settings, "demo_mode", enabled)
    monkeypatch.setattr(main, "ensure_demo_data", calls.append)

    with TestClient(main.app):
        pass

    assert len(calls) == int(enabled)


def test_manual_seed_requires_force_outside_sqlite(monkeypatch: pytest.MonkeyPatch, settings: Settings) -> None:
    seeded: list[Session] = []
    monkeypatch.setattr(settings, "database_url", "postgresql://host.invalid/nimbus")
    monkeypatch.setattr(seed, "seed_database", seeded.append)

    with pytest.raises(SystemExit) as error:
        seed.main([])
    assert error.value.code != 0
    assert seeded == []

    seed.main(["--force"])
    assert len(seeded) == 1


def test_manual_seed_runs_without_force_on_sqlite(monkeypatch: pytest.MonkeyPatch) -> None:
    seeded: list[Session] = []
    monkeypatch.setattr(seed, "seed_database", seeded.append)

    seed.main([])

    assert len(seeded) == 1
