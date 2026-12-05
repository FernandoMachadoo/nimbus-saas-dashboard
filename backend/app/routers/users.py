from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import ScalarSelect, func, or_, select
from sqlalchemy.orm import selectinload

from app.deps import AdminUser, DbSession, WritableAdmin
from app.models import Plan, Subscription, SubscriptionStatus, User
from app.schemas import SubscriptionOut, UserDetail, UserOut, UserPage, UserRow, UserUpdate
from app.timeutils import as_utc

router = APIRouter(prefix="/api/users", tags=["users"])

DAYS_PER_MONTH = 30.44


def _current_subscription(user: User) -> Subscription | None:
    active = [s for s in user.subscriptions if s.status == SubscriptionStatus.active]
    candidates = active or user.subscriptions
    return max(candidates, key=lambda s: (as_utc(s.started_at), s.id), default=None)


def _current_plan_column() -> ScalarSelect:
    """Equivalente SQL de `_current_subscription(...).plan`, para filtrar a listagem."""
    return (
        select(Subscription.plan)
        .where(Subscription.user_id == User.id)
        .order_by(
            (Subscription.status == SubscriptionStatus.active).desc(),
            Subscription.started_at.desc(),
            Subscription.id.desc(),
        )
        .limit(1)
        .correlate(User)
        .scalar_subquery()
    )


def _row_fields(user: User) -> dict:
    current = _current_subscription(user)
    is_paying = current is not None and current.status == SubscriptionStatus.active
    return {
        **UserOut.model_validate(user).model_dump(),
        "plan": current.plan if current else None,
        "mrr": float(current.monthly_amount) if is_paying else 0,
    }


def _lifetime_value(user: User) -> float:
    now = datetime.now(UTC)
    total = 0.0
    for sub in user.subscriptions:
        end = as_utc(sub.canceled_at) if sub.canceled_at else now
        months = max((end - as_utc(sub.started_at)).days / DAYS_PER_MONTH, 0)
        total += months * float(sub.monthly_amount)
    return round(total, 2)


def _find_user(db, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
    return user


@router.get("", response_model=UserPage)
def list_users(
    db: DbSession,
    _: AdminUser,
    search: str | None = Query(None, max_length=100),
    plan: Plan | None = None,
    state: Literal["active", "inactive"] | None = None,
    page: int = Query(1, ge=1, le=10_000),
    page_size: int = Query(10, ge=1, le=100),
) -> UserPage:
    query = select(User)
    if search:
        term = search.lower()
        # autoescape: "%" e "_" digitados pelo usuário são texto, não curingas
        columns = (func.lower(User.name), User.email, func.lower(User.company))
        query = query.where(or_(*(column.contains(term, autoescape=True) for column in columns)))
    if plan:
        query = query.where(_current_plan_column() == plan)
    if state:
        query = query.where(User.is_active.is_(state == "active"))

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    items = db.scalars(
        query.options(selectinload(User.subscriptions))
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return UserPage(items=[UserRow(**_row_fields(u)) for u in items], total=total, page=page, page_size=page_size)


@router.get("/{user_id}", response_model=UserDetail)
def get_user(user_id: int, db: DbSession, _: AdminUser) -> UserDetail:
    user = _find_user(db, user_id)
    history = sorted(user.subscriptions, key=lambda s: as_utc(s.started_at), reverse=True)
    return UserDetail(
        **_row_fields(user),
        lifetime_value=_lifetime_value(user),
        subscriptions=[SubscriptionOut.model_validate(s) for s in history],
    )


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: DbSession, admin: WritableAdmin) -> User:
    user = _find_user(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Você não pode alterar a própria conta")

    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    db.commit()
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, db: DbSession, admin: WritableAdmin) -> None:
    user = _find_user(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Você não pode excluir a própria conta")
    db.delete(user)
    db.commit()
