import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models import Plan, Subscription, SubscriptionStatus, User
from app.seed import DEMO_EMAIL, DEMO_PASSWORD, seed_database
from tests.conftest import register

REPORTS_SQL = Path(__file__).resolve().parents[2] / "database" / "002_reports.sql"


def add(db: Session, user: User, started: int, canceled: int | None = None, plan: Plan = Plan.pro) -> None:
    now = datetime.now(UTC)
    db.add(
        Subscription(
            user_id=user.id,
            plan=plan,
            monthly_amount=Decimal("100.00"),
            status=SubscriptionStatus.active if canceled is None else SubscriptionStatus.canceled,
            started_at=now - timedelta(days=started),
            canceled_at=None if canceled is None else now - timedelta(days=canceled),
        )
    )
    db.commit()


def churn_scenario(db: Session, user: User) -> None:
    """2 ativos no início dos últimos 30 dias (1 cancelou) e 3 que entraram e saíram dentro do período."""
    add(db, user, started=90)
    add(db, user, started=90, canceled=5)
    for _ in range(3):
        add(db, user, started=20, canceled=2)
    add(db, user, started=200, canceled=100)


def test_churn_ignores_subscriptions_born_inside_the_period(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    churn_scenario(db, db.query(User).one())

    body = client.get("/api/dashboard/summary?days=30", headers=admin).json()

    assert body["churn_rate"]["value"] == 50.0


@pytest.mark.parametrize("days", [7, 30, 90, 180, 365])
def test_churn_stays_between_0_and_100_on_demo_data(client: TestClient, db: Session, days: int) -> None:
    seed_database(db)
    token = client.post("/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}).json()

    headers = {"Authorization": f"Bearer {token['access_token']}"}
    churn = client.get(f"/api/dashboard/summary?days={days}", headers=headers).json()["churn_rate"]

    assert all(0 <= value <= 100 for value in [churn["value"], *churn["trend"]])


def test_sql_churn_report_matches_the_api_definition(db: Session) -> None:
    user = User(name="Pessoa", email="sql@teste.com", password_hash="x")
    db.add(user)
    db.commit()
    churn_scenario(db, user)
    query = REPORTS_SQL.read_text(encoding="utf-8").split("-- Churn dos")[1]
    query = query[query.index("SELECT") :].rstrip().rstrip(";")
    if db.get_bind().dialect.name == "sqlite":
        # Adapta as funções de data do Postgres; no Postgres a consulta roda como está no arquivo
        query = re.sub(r"NOW\(\) - INTERVAL '(\d+) days'", r"datetime('now', '-\1 days')", query)
        query = query.replace("NOW()", "datetime('now')")

    assert db.execute(text(query)).scalar() == 50.0


def test_plan_filter_uses_current_subscription(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    user = db.query(User).one()
    add(db, user, started=200, canceled=100, plan=Plan.starter)
    add(db, user, started=90, plan=Plan.enterprise)

    assert client.get("/api/users?plan=starter", headers=admin).json()["total"] == 0
    body = client.get("/api/users?plan=enterprise", headers=admin).json()
    assert body["total"] == 1
    assert body["items"][0]["plan"] == "enterprise"


def test_plan_filter_falls_back_to_latest_canceled_subscription(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    user = db.query(User).one()
    add(db, user, started=200, canceled=150, plan=Plan.starter)
    add(db, user, started=90, canceled=10, plan=Plan.pro)

    assert client.get("/api/users?plan=starter", headers=admin).json()["total"] == 0
    assert client.get("/api/users?plan=pro", headers=admin).json()["total"] == 1


@pytest.mark.parametrize(("term", "total"), [("pessoa", 2), ("MEMBRO@", 1), ("%", 0), ("_", 0), ("nada", 0)])
def test_search_treats_wildcards_literally(client: TestClient, term: str, total: int) -> None:
    admin = register(client, "admin@teste.com")
    register(client, "membro@teste.com")

    assert client.get("/api/users", params={"search": term}, headers=admin).json()["total"] == total


@pytest.mark.parametrize("query", ["page=0", "page=10001", "page_size=101", f"search={'a' * 101}"])
def test_listing_rejects_out_of_range_parameters(client: TestClient, query: str) -> None:
    admin = register(client, "admin@teste.com")

    assert client.get(f"/api/users?{query}", headers=admin).status_code == 422


def test_listing_accepts_upper_bounds(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")

    response = client.get(f"/api/users?page=10000&search={'a' * 100}", headers=admin)

    assert response.status_code == 200
