"""Popula o banco com dados de demonstração. APAGA usuários e assinaturas existentes.

Uso: python -m app.seed            (SQLite local)
     python -m app.seed --force    (qualquer outro banco)
"""

import argparse
import logging
import random
import re
import secrets
import unicodedata
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import Plan, Role, Subscription, SubscriptionStatus, User
from app.security import hash_password, verify_password
from app.timeutils import as_utc

logger = logging.getLogger("uvicorn.error")

DEMO_EMAIL = "demo@nimbus.dev"
DEMO_PASSWORD = "demo1234"
CUSTOMERS = 320
HISTORY_DAYS = 480
STALE_AFTER = timedelta(days=7)
SEED_CUSTOMER_EMAIL = re.compile(r"^[a-z]+\.[a-z]+\.\d+@exemplo\.com$")

PRICES = {Plan.starter: Decimal("49.00"), Plan.pro: Decimal("149.00"), Plan.enterprise: Decimal("499.00")}
PLAN_WEIGHTS = [0.55, 0.35, 0.10]

FIRST_NAMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Felipe", "Gabriela", "Heitor", "Isabela", "João",
               "Karina", "Lucas", "Marina", "Nicolas", "Olívia", "Paulo", "Renata", "Samuel", "Tainá", "Vitor"]
LAST_NAMES = ["Almeida", "Barbosa", "Cardoso", "Dias", "Esteves", "Ferreira", "Gomes", "Lima", "Moreira",
              "Nogueira", "Oliveira", "Pereira", "Queiroz", "Ribeiro", "Santos", "Teixeira"]
COMPANIES = ["Atlas Logística", "Brisa Foods", "Cobalto Tech", "Delta Seguros", "Estação Digital", "Farol Educação",
             "Grão Café", "Horizonte Energia", "Ipê Saúde", "Jade Design", "Kairos Labs", "Lume Varejo"]


class ForeignAccountsError(RuntimeError):
    """O banco tem contas que não vieram do seed: a demonstração pública não pode expô-las."""

    def __init__(self) -> None:
        super().__init__(
            "Modo demo: o banco tem contas que não são do seed; o boot foi abortado e nada foi apagado. "
            "Use um banco novo ou, para apagar tudo e recriar a demonstração, rode: python -m app.seed --force"
        )


def ascii_email(value: str) -> str:
    return unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()


def seed_database(db: Session) -> None:
    """Substitui todo o conteúdo pelos dados de demonstração, em uma única transação."""
    rng = random.Random(42)
    now = datetime.now(UTC)

    db.execute(delete(Subscription))
    db.execute(delete(User))

    db.add(
        User(
            name="Helena Castro",
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
            role=Role.admin,
            company="Nimbus",
            created_at=now - timedelta(days=HISTORY_DAYS),
        )
    )

    # Clientes não fazem login: senha aleatória descartada. Um hash só, porque bcrypt é lento de propósito.
    customer_hash = hash_password(secrets.token_urlsafe(32))

    for index in range(CUSTOMERS):
        first, last = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
        # Sorteio enviesado para o presente: a base cresce ao longo do tempo
        joined = now - timedelta(days=int(HISTORY_DAYS * rng.random() ** 1.6))
        plan = rng.choices(list(Plan), weights=PLAN_WEIGHTS)[0]
        canceled_at = None
        if rng.random() < 0.34:
            # Cancelamentos se concentram nos primeiros meses, como em uma base real
            candidate = joined + timedelta(days=int(rng.expovariate(1 / 75)) + 3)
            canceled_at = candidate if candidate < now else None

        user = User(
            name=f"{first} {last}",
            email=ascii_email(f"{first}.{last}.{index}@exemplo.com"),
            password_hash=customer_hash,
            company=rng.choice(COMPANIES),
            created_at=joined,
            is_active=canceled_at is None,
        )
        user.subscriptions.append(
            Subscription(
                plan=plan,
                monthly_amount=PRICES[plan],
                status=SubscriptionStatus.canceled if canceled_at else SubscriptionStatus.active,
                started_at=joined,
                canceled_at=canceled_at,
            )
        )
        db.add(user)

    db.commit()


def _has_foreign_accounts(db: Session) -> bool:
    emails = db.scalars(select(User.email).where(User.email != DEMO_EMAIL))
    return any(not SEED_CUSTOMER_EMAIL.match(email) for email in emails)


def _needs_refresh(db: Session) -> bool:
    demo = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if demo is None or demo.role != Role.admin or not demo.is_active:
        return True
    if not verify_password(DEMO_PASSWORD, demo.password_hash):
        return True
    if db.scalar(select(User.id).where(User.role == Role.admin, User.id != demo.id).limit(1)):
        return True
    # Seeds antigos davam aos clientes a mesma senha pública da conta demo
    customer = db.scalar(select(User).where(User.id != demo.id).limit(1))
    if customer is None or verify_password(DEMO_PASSWORD, customer.password_hash):
        return True
    newest = db.scalar(select(func.max(Subscription.started_at)))
    return newest is None or datetime.now(UTC) - as_utc(newest) > STALE_AFTER


def ensure_demo_data(db: Session) -> bool:
    """Semeia a demonstração se o banco estiver vazio ou desatualizado. Idempotente.

    Levanta `ForeignAccountsError`, sem apagar nada, se houver contas que não vieram do seed.
    """
    if db.scalar(select(func.count(User.id))):
        if _has_foreign_accounts(db):
            raise ForeignAccountsError
        if not _needs_refresh(db):
            return False
    try:
        seed_database(db)
    except IntegrityError:
        db.rollback()
        # Outra instância semeando ao mesmo tempo: só segue se o que ficou no banco for uma demonstração válida
        if _has_foreign_accounts(db) or _needs_refresh(db):
            raise
        logger.info("Modo demo: dados de demonstração já recriados por outro processo")
        return False
    logger.info("Modo demo: dados de demonstração recriados")
    return True


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.seed", description="Recria os dados de demonstração.")
    parser.add_argument("--force", action="store_true", help="obrigatório fora de SQLite: apaga os dados existentes")
    args = parser.parse_args(argv)

    if not get_settings().is_sqlite and not args.force:
        parser.error("o banco não é SQLite e o seed apaga todos os usuários; confirme com --force")

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    print(f"Seed concluído: {CUSTOMERS} clientes. Login: {DEMO_EMAIL} / {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
