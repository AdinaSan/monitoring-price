"""Настройка structlog."""

import logging

import structlog

from app.config.settings import LogFormat, Settings
from app.services.sentry import sentry_processor

SERVICE_NAME = "bot"


def setup_logging(settings: Settings, *, sentry_enabled: bool = False) -> None:
    """Подключает structlog к стандартному logging (его же использует aiogram).

    Каждая запись содержит `service`, `level` и время ISO; в проде (`LOG_FORMAT=json`) — одна
    JSON-строка на запись. При `sentry_enabled` ошибки с исключением дополнительно уходят в Sentry.
    """
    level = logging.getLevelNamesMapping()[settings.log_level]
    logging.basicConfig(level=level, format="%(message)s")
    renderer: structlog.typing.Processor = (
        structlog.processors.JSONRenderer(ensure_ascii=False)
        if settings.log_format is LogFormat.JSON
        else structlog.dev.ConsoleRenderer()
    )
    processors: list[structlog.typing.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
    ]
    if sentry_enabled:
        processors.append(sentry_processor)
    processors += [structlog.processors.format_exc_info, renderer]
    structlog.configure(
        processors=processors,
        wrapper_class=structlog.make_filtering_bound_logger(level),
    )
    structlog.contextvars.bind_contextvars(service=SERVICE_NAME)
