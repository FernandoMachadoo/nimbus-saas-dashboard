"""Sobe a API para os testes E2E com um SQLite descartável, fora do repositório."""

import os
import sys
import tempfile
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[2] / "backend"

workdir = Path(tempfile.gettempdir()) / "nimbus-e2e-api"
workdir.mkdir(exist_ok=True)
database = workdir / "e2e.db"
database.unlink(missing_ok=True)

os.environ["DATABASE_URL"] = f"sqlite:///{database.as_posix()}"
# Fora de backend/: nem o nimbus.db nem um .env local entram no teste
os.chdir(workdir)
sys.path.insert(0, str(BACKEND))

import uvicorn  # noqa: E402

uvicorn.run("app.main:app", host="127.0.0.1", port=8001, log_level="warning")
