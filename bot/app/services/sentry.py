"""Необязательная отправка ошибок в Sentry: без `SENTRY_DSN` ничего не делает."""

import sentry_sdk
from sentry_sdk.integrations.asyncio import AsyncioIntegration
from structlog.typing import EventDict, WrappedLogger

from app.config import Settings

ERROR_LEVELS = frozenset({"error", "critical"})


def init_sentry(settings: Settings, service: str) -> bool:
    """Инициализирует Sentry, если задан DSN; возвращает, включён ли он."""
    if settings.sentry_dsn is None:
        return False
    sentry_sdk.init(
        dsn=settings.sentry_dsn.get_secret_value(),
        environment=settings.sentry_environment,
        release=settings.sentry_release,
        traces_sample_rate=settings.sentry_traces_sample_rate,
        integrations=[AsyncioIntegration()],
    )
    sentry_sdk.set_tag("service", service)
    return True


def sentry_processor(_: WrappedLogger, __: str, event_dict: EventDict) -> EventDict:
    """Processor structlog: ошибки с исключением уходят в Sentry (stdlib-логи ловит сам SDK)."""
    exc = event_dict.get("exc_info")
    if event_dict.get("level") in ERROR_LEVELS and isinstance(exc, BaseException):
        sentry_sdk.capture_exception(exc)
    return event_dict
