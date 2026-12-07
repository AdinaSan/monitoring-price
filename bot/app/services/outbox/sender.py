"""Отправка в Telegram: лимиты, 429 и классификация ошибок."""

import structlog
from aiogram import Bot
from aiogram.exceptions import (
    TelegramAPIError,
    TelegramBadRequest,
    TelegramForbiddenError,
    TelegramRetryAfter,
)

from app.config.constants import TELEGRAM_BLOCKED_MARKER
from app.services.outbox.limiter import RateLimiter
from app.services.outbox.models import (
    BotBlockedError,
    DeadReason,
    OutgoingMessage,
    PermanentDeliveryError,
    TransientDeliveryError,
)

log = structlog.get_logger(__name__)


class TelegramSender:
    """Шлёт сообщение с соблюдением лимитов и переводит ошибки Telegram в ошибки доставки."""

    def __init__(self, bot: Bot, limiter: RateLimiter, retry_after_max_waits: int) -> None:
        self._bot = bot
        self._limiter = limiter
        self._max_waits = retry_after_max_waits

    async def send(self, chat_id: int, message: OutgoingMessage) -> None:
        """429 ждём и повторяем без траты попытки (не более `retry_after_max_waits` раз подряд)."""
        for _ in range(self._max_waits):
            await self._limiter.acquire(chat_id)
            try:
                await self._bot.send_message(
                    chat_id, message.text, reply_markup=message.reply_markup
                )
            except TelegramRetryAfter as exc:
                log.warning("telegram_retry_after", chat_id=chat_id, seconds=exc.retry_after)
                self._limiter.pause(exc.retry_after)
                continue
            except TelegramForbiddenError as exc:
                if TELEGRAM_BLOCKED_MARKER in exc.message.lower():
                    raise BotBlockedError(exc.message) from exc
                raise PermanentDeliveryError(DeadReason.TELEGRAM_FORBIDDEN, exc.message) from exc
            except TelegramBadRequest as exc:
                raise PermanentDeliveryError(DeadReason.TELEGRAM_BAD_REQUEST, exc.message) from exc
            except TelegramAPIError as exc:
                raise TransientDeliveryError(repr(exc)) from exc
            return
        raise TransientDeliveryError("telegram: слишком много 429 подряд")
