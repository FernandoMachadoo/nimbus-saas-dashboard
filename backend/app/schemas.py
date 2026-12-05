from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.models import Plan, Role, SubscriptionStatus
from app.security import BCRYPT_MAX_BYTES

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Company = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class RegisterIn(BaseModel):
    name: Name
    email: EmailStr
    password: str = Field(min_length=8, max_length=BCRYPT_MAX_BYTES)
    company: Company | None = None

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode()) > BCRYPT_MAX_BYTES:
            raise ValueError(f"A senha deve ter no máximo {BCRYPT_MAX_BYTES} bytes (acentos contam em dobro)")
        return value

    @field_validator("company")
    @classmethod
    def blank_company_is_none(cls, value: str | None) -> str | None:
        return value or None


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class MetaOut(BaseModel):
    demo_mode: bool
    registration_open: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: Role
    is_active: bool
    company: str | None
    created_at: datetime


class UserUpdate(BaseModel):
    role: Role | None = None
    is_active: bool | None = None


class UserRow(UserOut):
    plan: Plan | None = None
    mrr: float = 0


class SubscriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plan: Plan
    status: SubscriptionStatus
    monthly_amount: float
    started_at: datetime
    canceled_at: datetime | None


class UserDetail(UserRow):
    lifetime_value: float
    subscriptions: list[SubscriptionOut]


class UserPage(BaseModel):
    items: list[UserRow]
    total: int
    page: int
    page_size: int


class Kpi(BaseModel):
    value: float
    change_pct: float | None = None
    trend: list[float] = []


class SummaryOut(BaseModel):
    mrr: Kpi
    active_customers: Kpi
    new_signups: Kpi
    churn_rate: Kpi


class RevenuePoint(BaseModel):
    month: str
    revenue: float
    subscriptions: int


class PlanSlice(BaseModel):
    plan: Plan
    customers: int
    revenue: float


class MovementPoint(BaseModel):
    month: str
    new: float
    churned: float
    net: float


class CohortRow(BaseModel):
    cohort: str
    size: int
    retention: list[float | None]


class AccountSlice(BaseModel):
    company: str
    mrr: float
    customers: int


class ActivityEvent(BaseModel):
    type: Literal["subscribed", "canceled"]
    at: datetime
    user_id: int
    customer: str
    company: str | None
    plan: Plan
    amount: float
