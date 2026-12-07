"""Доставка уведомлений из outbox (Redis Streams) в Telegram."""

from app.services.outbox.runner import OutboxRunner, build_outbox_runner

__all__ = ["OutboxRunner", "build_outbox_runner"]
