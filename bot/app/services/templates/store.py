"""Кеш шаблонов в памяти: TTL, повтор после сбоя, последний удачный набор, встроенные тексты."""

import asyncio
import time
from collections.abc import Awaitable, Callable

import structlog

from app.services.templates.defaults import builtin_template, builtin_templates
from app.services.templates.models import NotificationTemplate, TemplateEvent, TemplatesResponse

log = structlog.get_logger(__name__)

type Fetch = Callable[[], Awaitable[TemplatesResponse]]


class TemplateStore:
    """Отдаёт шаблон события; тянет набор с бэкенда не чаще раза в `ttl_seconds`.

    Порядок: свежий кеш -> запрос -> при ошибке прошлый удачный набор -> встроенные тексты.
    После сбоя следующая попытка через `retry_seconds`, а не через TTL.
    """

    def __init__(
        self,
        fetch: Fetch,
        *,
        ttl_seconds: float,
        retry_seconds: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._fetch = fetch
        self._ttl = ttl_seconds
        self._retry = retry_seconds
        self._clock = clock
        self._lock = asyncio.Lock()
        self._current: TemplatesResponse | None = None
        self._refresh_at = 0.0

    async def get(self, event: TemplateEvent) -> NotificationTemplate | None:
        """Шаблон события; None — такого события нет ни у бэкенда, ни среди встроенных."""
        await self._refresh_if_due()
        if self._current is not None:
            for item in self._current.items:
                if item.event == event.value:
                    return item
        return builtin_template(event)

    async def _refresh_if_due(self) -> None:
        if self._clock() < self._refresh_at:
            return
        async with self._lock:
            if self._clock() < self._refresh_at:
                return
            try:
                fetched = await self._fetch()
            except Exception as exc:  # любой сбой: остаёмся на прошлом наборе
                self._refresh_at = self._clock() + self._retry
                log.warning(
                    "templates_refresh_failed",
                    error=repr(exc),
                    using=self._current.version if self._current else "builtin",
                    retry_in=self._retry,
                )
                if self._current is None:
                    self._current = builtin_templates()
                return
            self._current = fetched
            self._refresh_at = self._clock() + self._ttl
            log.info("templates_refreshed", version=fetched.version, count=len(fetched.items))
