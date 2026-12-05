-- Nimbus: schema PostgreSQL (Neon)
-- Espelha app/models.py. A API também cria as tabelas no boot via create_all;
-- este script serve para provisionar o banco manualmente e documentar o modelo.

CREATE TYPE user_role AS ENUM ('admin', 'member');
CREATE TYPE subscription_plan AS ENUM ('starter', 'pro', 'enterprise');
CREATE TYPE subscription_status AS ENUM ('active', 'canceled');

CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          user_role    NOT NULL DEFAULT 'member',
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    company       VARCHAR(120),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE TABLE subscriptions (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    plan           subscription_plan   NOT NULL,
    status         subscription_status NOT NULL DEFAULT 'active',
    monthly_amount NUMERIC(10, 2)      NOT NULL,
    started_at     TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    canceled_at    TIMESTAMPTZ
);

CREATE INDEX ix_subscriptions_user_id ON subscriptions (user_id);
