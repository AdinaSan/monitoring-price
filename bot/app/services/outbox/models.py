"""Модели записи outbox, исходящего сообщения и ошибок доставки."""

import json
from datetime import datetime
from enum import StrEnum

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config.constants import Language


class OutboxType(StrEnum):
    """Типы уведомлений контракта (realtime-events.md); у каждого — обработчик в реестре."""

    TASK_ASSIGNED = "task.assigned"
    LOCK_REMINDER = "lock.reminder"
    ROWS_RETURNED = "rows.returned"
    COLLECTION_SUMMARY = "collection.summary"
    THANKS_DIGEST = "thanks.digest"
    OPERATOR_UNLINKED = "operator.unlinked"


class DeadReason(StrEnum):
    """Причины перевода записи в dead-letter."""

    INVALID_MESSAGE = "invalid_message"
    INVALID_PAYLOAD = "invalid_payload"
    UNKNOWN_TYPE = "unknown_type"
    MAX_ATTEMPTS = "max_attempts"
    TELEGRAM_BAD_REQUEST = "telegram_bad_request"
    TELEGRAM_FORBIDDEN = "telegram_forbidden"


class OutboxEvent(BaseModel):
    """Запись `pm:bot:outbox`; `type` — строка: неизвестный тип отсекает диспетчер."""

    model_config = ConfigDict(frozen=True)

    id: str = Field(min_length=1)
    type: str = Field(min_length=1)
    telegram_id: int = Field(gt=0)
    language: Language
    payload: dict[str, object]
    created_at: datetime

    @field_validator("payload", mode="before")
    @classmethod
    def _parse_payload(cls, value: object) -> object:
        """`payload` приходит JSON-строкой."""
        return json.loads(value) if isinstance(value, str | bytes) else value


class OutgoingMessage(BaseModel):
    """Готовое к отправке сообщение: текст и клавиатура."""

    model_config = ConfigDict(arbitrary_types_allowed=True, frozen=True)

    text: str
    reply_markup: InlineKeyboardMarkup | None = None


class DeliveryError(Exception):
    """Базовая ошибка доставки."""


class PermanentDeliveryError(DeliveryError):
    """Повтор не поможет: запись уходит в dead-letter с причиной."""

    def __init__(self, reason: DeadReason, detail: str = "") -> None:
        super().__init__(f"{reason.value}: {detail}" if detail else reason.value)
        self.reason = reason
        self.detail = detail


class BotBlockedError(DeliveryError):
    """Пользователь заблокировал бота (Telegram 403)."""


class TransientDeliveryError(DeliveryError):
    """Временный сбой Telegram: повтор имеет смысл."""
