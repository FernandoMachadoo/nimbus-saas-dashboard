"""Limite de tentativas em memória (janela deslizante), por IP e por rota.

Vale para uma única instância da API: os contadores zeram a cada reinício.
"""

import math
import time
from collections import deque
from threading import Lock

from fastapi import HTTPException, Request, status

from app.config import get_settings

MAX_TRACKED_KEYS = 10_000


class RateLimiter:
    def __init__(self, max_keys: int = MAX_TRACKED_KEYS) -> None:
        self._hits: dict[str, tuple[float, deque[float]]] = {}
        self._lock = Lock()
        self._max_keys = max_keys

    def hit(self, key: str, limit: int, window: int) -> int | None:
        """Registra uma tentativa. Se o limite estourou, devolve os segundos de espera."""
        now = time.monotonic()
        with self._lock:
            if key not in self._hits and len(self._hits) >= self._max_keys:
                self._evict(now)
            _, hits = self._hits.get(key, (0.0, deque()))
            while hits and hits[0] <= now - window:
                hits.popleft()
            if len(hits) >= limit:
                return max(1, math.ceil(hits[0] + window - now))
            hits.append(now)
            self._hits[key] = (now + window, hits)
            return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def _evict(self, now: float) -> None:
        for key in [key for key, (expires, _) in self._hits.items() if expires <= now]:
            del self._hits[key]
        # Ainda cheio: descarta a chave mais antiga para a memória não crescer sem limite
        if len(self._hits) >= self._max_keys:
            del self._hits[next(iter(self._hits))]


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    hops = get_settings().trusted_proxy_hops
    if hops:
        # O header pode chegar em várias linhas; ler só a primeira deixaria o cliente escolher o próprio IP
        header = ",".join(request.headers.getlist("x-forwarded-for"))
        forwarded = [part.strip() for part in header.split(",") if part.strip()]
        # Só as últimas entradas são escritas por proxies confiáveis; o início da lista é forjável
        if len(forwarded) >= hops:
            return forwarded[-hops]
    return request.client.host if request.client else "unknown"


def _enforce(request: Request, scope: str, limit: int, window: int) -> None:
    retry_after = limiter.hit(f"{scope}:{client_ip(request)}", limit, window)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Muitas tentativas. Aguarde um pouco e tente novamente.",
            headers={"Retry-After": str(retry_after)},
        )


def limit_login(request: Request) -> None:
    settings = get_settings()
    _enforce(request, "login", settings.login_rate_limit, settings.login_rate_window_seconds)


def limit_register(request: Request) -> None:
    settings = get_settings()
    _enforce(request, "register", settings.register_rate_limit, settings.register_rate_window_seconds)
