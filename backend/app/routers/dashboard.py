from collections import defaultdict
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from itertools import pairwise

from fastapi import APIRouter, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.deps import AdminUser, DbSession
from app.models import Plan, Subscription, User
from app.schemas import (
    AccountSlice,
    ActivityEvent,
    CohortRow,
    Kpi,
    MovementPoint,
    PlanSlice,
    RevenuePoint,
    SummaryOut,
    UserOut,
)
from app.timeutils import as_utc

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

TREND_POINTS = 12
MONTH_LABELS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]


def _is_active_at(sub: Subscription, moment: datetime) -> bool:
    started = as_utc(sub.started_at) <= moment
    not_canceled = sub.canceled_at is None or as_utc(sub.canceled_at) > moment
    return started and not_canceled


def _mrr_at(subs: Iterable[Subscription], moment: datetime) -> float:
    return sum(float(s.monthly_amount) for s in subs if _is_active_at(s, moment))


def _customers_at(subs: Iterable[Subscription], moment: datetime) -> int:
    return len({s.user_id for s in subs if _is_active_at(s, moment)})


def _churn(subs: list[Subscription], start: datetime, end: datetime) -> float:
    """Dos ativos no início do período, a fração que cancelou até o fim dele (0..100)."""
    active_at_start = [s for s in subs if _is_active_at(s, start)]
    if not active_at_start:
        return 0.0
    canceled = sum(1 for s in active_at_start if not _is_active_at(s, end))
    return round(canceled / len(active_at_start) * 100, 2)


def _change_pct(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round((current - previous) / previous * 100, 1)


def _load_subscriptions(db: Session) -> list[Subscription]:
    return list(db.scalars(select(Subscription)).all())


def _shift_month(moment: datetime, months: int) -> datetime:
    index = moment.year * 12 + (moment.month - 1) + months
    return moment.replace(year=index // 12, month=index % 12 + 1, day=1)


def _month_start(moment: datetime) -> datetime:
    return moment.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _month_label(moment: datetime) -> str:
    return f"{MONTH_LABELS[moment.month - 1]}/{moment.year % 100:02d}"


def _edges(start: datetime, end: datetime, buckets: int) -> list[datetime]:
    step = (end - start) / buckets
    return [start + step * index for index in range(buckets + 1)]


@router.get("/summary", response_model=SummaryOut)
def summary(db: DbSession, _: AdminUser, days: int = Query(30, ge=7, le=365)) -> SummaryOut:
    now = datetime.now(UTC)
    period = timedelta(days=days)
    previous = now - period
    before_previous = previous - period
    subs = _load_subscriptions(db)
    signups = [as_utc(created) for created in db.scalars(select(User.created_at)).all()]

    mrr, mrr_prev = _mrr_at(subs, now), _mrr_at(subs, previous)
    customers, customers_prev = _customers_at(subs, now), _customers_at(subs, previous)
    new_signups = sum(1 for created in signups if created > previous)
    new_signups_prev = sum(1 for created in signups if before_previous < created <= previous)
    churn, churn_prev = _churn(subs, previous, now), _churn(subs, before_previous, previous)

    edges = _edges(previous, now, TREND_POINTS)
    windows = list(pairwise(edges))

    return SummaryOut(
        mrr=Kpi(
            value=round(mrr, 2),
            change_pct=_change_pct(mrr, mrr_prev),
            trend=[round(_mrr_at(subs, end), 2) for _, end in windows],
        ),
        active_customers=Kpi(
            value=customers,
            change_pct=_change_pct(customers, customers_prev),
            trend=[_customers_at(subs, end) for _, end in windows],
        ),
        new_signups=Kpi(
            value=new_signups,
            change_pct=_change_pct(new_signups, new_signups_prev),
            trend=[sum(1 for created in signups if start < created <= end) for start, end in windows],
        ),
        churn_rate=Kpi(
            value=churn,
            change_pct=_change_pct(churn, churn_prev),
            trend=[_churn(subs, start, end) for start, end in windows],
        ),
    )


@router.get("/revenue", response_model=list[RevenuePoint])
def revenue(db: DbSession, _: AdminUser, months: int = 12) -> list[RevenuePoint]:
    months = max(1, min(months, 36))
    now = datetime.now(UTC)
    current_month = _month_start(now)
    subs = _load_subscriptions(db)

    points = []
    for offset in range(months - 1, -1, -1):
        month_start = _shift_month(current_month, -offset)
        # O mês corrente é medido até agora; os fechados, no último instante do mês
        month_end = min(_shift_month(month_start, 1) - timedelta(seconds=1), now)
        active = [s for s in subs if _is_active_at(s, month_end)]
        points.append(
            RevenuePoint(
                month=_month_label(month_start),
                revenue=round(sum(float(s.monthly_amount) for s in active), 2),
                subscriptions=len(active),
            )
        )
    return points


@router.get("/movements", response_model=list[MovementPoint])
def movements(db: DbSession, _: AdminUser, months: int = 12) -> list[MovementPoint]:
    months = max(1, min(months, 36))
    current_month = _month_start(datetime.now(UTC))
    subs = _load_subscriptions(db)

    points = []
    for offset in range(months - 1, -1, -1):
        start = _shift_month(current_month, -offset)
        end = _shift_month(start, 1)
        new = sum(float(s.monthly_amount) for s in subs if start <= as_utc(s.started_at) < end)
        lost = sum(float(s.monthly_amount) for s in subs if s.canceled_at and start <= as_utc(s.canceled_at) < end)
        points.append(
            MovementPoint(
                month=_month_label(start), new=round(new, 2), churned=round(lost, 2), net=round(new - lost, 2)
            )
        )
    return points


@router.get("/retention", response_model=list[CohortRow])
def retention(db: DbSession, _: AdminUser, months: int = 8) -> list[CohortRow]:
    months = max(2, min(months, 12))
    now = datetime.now(UTC)
    current_month = _month_start(now)
    subs = _load_subscriptions(db)

    rows = []
    for offset in range(months - 1, -1, -1):
        start = _shift_month(current_month, -offset)
        end = _shift_month(start, 1)
        cohort = [s for s in subs if start <= as_utc(s.started_at) < end]

        cells: list[float | None] = []
        for age in range(offset + 1):
            moment = min(_shift_month(start, age + 1) - timedelta(seconds=1), now)
            alive = sum(1 for s in cohort if _is_active_at(s, moment))
            cells.append(round(alive / len(cohort) * 100, 1) if cohort else None)
        rows.append(CohortRow(cohort=_month_label(start), size=len(cohort), retention=cells))
    return rows


@router.get("/accounts", response_model=list[AccountSlice])
def accounts(db: DbSession, _: AdminUser, limit: int = 6) -> list[AccountSlice]:
    limit = max(1, min(limit, 20))
    now = datetime.now(UTC)
    subs = db.scalars(select(Subscription).options(joinedload(Subscription.user))).all()

    totals: dict[str, float] = defaultdict(float)
    seats: dict[str, int] = defaultdict(int)
    for sub in subs:
        if _is_active_at(sub, now) and sub.user.company:
            totals[sub.user.company] += float(sub.monthly_amount)
            seats[sub.user.company] += 1

    ranked = sorted(totals.items(), key=lambda item: item[1], reverse=True)[:limit]
    return [AccountSlice(company=name, mrr=round(mrr, 2), customers=seats[name]) for name, mrr in ranked]


@router.get("/activity", response_model=list[ActivityEvent])
def activity(db: DbSession, _: AdminUser, limit: int = 12) -> list[ActivityEvent]:
    limit = max(1, min(limit, 50))
    subs = db.scalars(select(Subscription).options(joinedload(Subscription.user))).all()

    events = []
    for sub in subs:
        common = {
            "user_id": sub.user_id,
            "customer": sub.user.name,
            "company": sub.user.company,
            "plan": sub.plan,
            "amount": float(sub.monthly_amount),
        }
        events.append(ActivityEvent(type="subscribed", at=as_utc(sub.started_at), **common))
        if sub.canceled_at:
            events.append(ActivityEvent(type="canceled", at=as_utc(sub.canceled_at), **common))

    return sorted(events, key=lambda event: event.at, reverse=True)[:limit]


@router.get("/plans", response_model=list[PlanSlice])
def plans(db: DbSession, _: AdminUser) -> list[PlanSlice]:
    now = datetime.now(UTC)
    active = [s for s in _load_subscriptions(db) if _is_active_at(s, now)]
    return [
        PlanSlice(
            plan=plan,
            customers=sum(1 for s in active if s.plan == plan),
            revenue=round(sum(float(s.monthly_amount) for s in active if s.plan == plan), 2),
        )
        for plan in Plan
    ]


@router.get("/recent-signups", response_model=list[UserOut])
def recent_signups(db: DbSession, _: AdminUser, limit: int = 6) -> list[User]:
    limit = max(1, min(limit, 20))
    return list(db.scalars(select(User).order_by(User.created_at.desc()).limit(limit)).all())
