from datetime import UTC, datetime


def as_utc(value: datetime) -> datetime:
    """SQLite devolve datetimes sem timezone; Postgres devolve com."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)
