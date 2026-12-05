from datetime import UTC, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Plan, Subscription, User
from tests.conftest import register


def test_first_user_is_admin_and_next_is_member(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    member = register(client, "membro@teste.com")

    assert client.get("/api/auth/me", headers=admin).json()["role"] == "admin"
    assert client.get("/api/auth/me", headers=member).json()["role"] == "member"


def test_duplicate_email_is_rejected(client: TestClient) -> None:
    register(client, "dup@teste.com")
    response = client.post(
        "/api/auth/register",
        json={"name": "Outra Pessoa", "email": "DUP@teste.com", "password": "senha-segura"},
    )
    assert response.status_code == 409


def test_login_with_wrong_password_fails(client: TestClient) -> None:
    register(client, "login@teste.com")
    response = client.post("/api/auth/login", json={"email": "login@teste.com", "password": "errada123"})
    assert response.status_code == 401


def test_requests_without_token_are_unauthorized(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code == 401


def test_member_cannot_access_admin_routes(client: TestClient) -> None:
    register(client, "admin@teste.com")
    member = register(client, "membro@teste.com")

    assert client.get("/api/users", headers=member).status_code == 403
    assert client.get("/api/dashboard/summary", headers=member).status_code == 403


def test_admin_cannot_deactivate_own_account(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    admin_id = client.get("/api/auth/me", headers=admin).json()["id"]

    response = client.patch(f"/api/users/{admin_id}", json={"is_active": False}, headers=admin)
    assert response.status_code == 400


def test_deactivated_user_loses_access(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    member = register(client, "membro@teste.com")
    member_id = client.get("/api/auth/me", headers=member).json()["id"]

    client.patch(f"/api/users/{member_id}", json={"is_active": False}, headers=admin)
    assert client.get("/api/auth/me", headers=member).status_code == 401


def test_summary_counts_only_active_subscriptions(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    now = datetime.now(UTC)
    user = db.query(User).first()
    db.add_all(
        [
            Subscription(
                user_id=user.id,
                plan=Plan.pro,
                monthly_amount=Decimal("149.00"),
                started_at=now - timedelta(days=90),
            ),
            Subscription(
                user_id=user.id,
                plan=Plan.starter,
                monthly_amount=Decimal("49.00"),
                started_at=now - timedelta(days=90),
                canceled_at=now - timedelta(days=5),
            ),
        ]
    )
    db.commit()

    body = client.get("/api/dashboard/summary", headers=admin).json()
    assert body["mrr"]["value"] == 149.0
    assert body["churn_rate"]["value"] == 50.0


def test_revenue_returns_requested_months(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    body = client.get("/api/dashboard/revenue?months=6", headers=admin).json()
    assert len(body) == 6


def add_subscription(db: Session, user: User, days_ago: int, canceled_days_ago: int | None = None) -> None:
    now = datetime.now(UTC)
    db.add(
        Subscription(
            user_id=user.id,
            plan=Plan.pro,
            monthly_amount=Decimal("100.00"),
            started_at=now - timedelta(days=days_ago),
            canceled_at=now - timedelta(days=canceled_days_ago) if canceled_days_ago is not None else None,
        )
    )
    db.commit()


def test_summary_accepts_period_and_returns_trends(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    add_subscription(db, db.query(User).first(), days_ago=40, canceled_days_ago=3)

    body = client.get("/api/dashboard/summary?days=7", headers=admin).json()

    assert body["churn_rate"]["value"] == 100.0
    assert len(body["mrr"]["trend"]) == 12
    assert body["mrr"]["trend"][0] == 100.0
    assert body["mrr"]["trend"][-1] == 0


def test_summary_rejects_invalid_period(client: TestClient) -> None:
    admin = register(client, "admin@teste.com")
    assert client.get("/api/dashboard/summary?days=1", headers=admin).status_code == 422


def test_movements_split_new_and_churned_revenue(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    add_subscription(db, db.query(User).first(), days_ago=0, canceled_days_ago=0)

    current = client.get("/api/dashboard/movements?months=2", headers=admin).json()[-1]

    assert current["new"] == 100.0
    assert current["churned"] == 100.0
    assert current["net"] == 0


def test_retention_starts_full_and_shrinks_triangle(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    add_subscription(db, db.query(User).first(), days_ago=0)

    rows = client.get("/api/dashboard/retention?months=3", headers=admin).json()

    assert [len(row["retention"]) for row in rows] == [3, 2, 1]
    assert rows[-1]["size"] == 1
    assert rows[-1]["retention"] == [100.0]
    assert rows[0]["retention"][0] is None


def test_activity_lists_cancellation_before_older_subscription(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    add_subscription(db, db.query(User).first(), days_ago=30, canceled_days_ago=1)

    body = client.get("/api/dashboard/activity", headers=admin).json()

    assert [event["type"] for event in body] == ["canceled", "subscribed"]


def test_user_detail_includes_history_and_lifetime_value(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    user = db.query(User).first()
    add_subscription(db, user, days_ago=61)

    body = client.get(f"/api/users/{user.id}", headers=admin).json()

    assert body["plan"] == "pro"
    assert body["mrr"] == 100.0
    assert len(body["subscriptions"]) == 1
    assert 195 < body["lifetime_value"] < 205


def test_users_can_be_filtered_by_plan_and_state(client: TestClient, db: Session) -> None:
    admin = register(client, "admin@teste.com")
    register(client, "membro@teste.com")
    add_subscription(db, db.query(User).first(), days_ago=5)

    assert client.get("/api/users?plan=pro", headers=admin).json()["total"] == 1
    assert client.get("/api/users?plan=starter", headers=admin).json()["total"] == 0
    assert client.get("/api/users?state=inactive", headers=admin).json()["total"] == 0
