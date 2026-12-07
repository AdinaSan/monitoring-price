"""`lock.reminder` — «маркет скоро освободится» (шаблон `lock_expiry_reminder`)."""

import math
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Final

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, Field

from app.i18n import Translator
from app.i18n.phrases import duration_phrase
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.base import TemplateHandler, TemplateValues
from app.services.templates import TemplateEvent, TemplateStore

SECONDS_PER_MINUTE: Final = 60

type Clock = Callable[[], datetime]


def utc_now() -> datetime:
    return datetime.now(UTC)


class LockReminderPayload(BaseModel):
    """`payload` события `lock.reminder` (контракт realtime-events.md)."""

    task_id: str = Field(min_length=1)
    store_name: str = Field(min_length=1)
    expires_at: datetime = Field(description="Когда маркет будет автоматически освобождён")


class LockReminderHandler(TemplateHandler[LockReminderPayload]):
    """Напоминание за ~15 минут до автоосвобождения; кнопка ведёт сразу в маркет (`task_<id>`).

    Переменные шаблона:
    - `store` — название маркета;
    - `time_left` — «15 минут»: время до `expires_at` на момент сборки, округлено вверх;
    - `idle` — «почти 3 часа»: время без активности. Бэкенд шлёт напоминание, когда до
      освобождения остаётся ~15 минут, а освобождение наступает через `lock_timeout` без
      активности, поэтому простой = `lock_timeout` − `time_left`.
    """

    payload_model = LockReminderPayload
    template_event = TemplateEvent.LOCK_EXPIRY_REMINDER

    def __init__(
        self,
        templates: TemplateStore,
        *,
        link: MiniAppLink,
        lock_timeout_minutes: int,
        clock: Clock = utc_now,
    ) -> None:
        super().__init__(templates)
        self._link = link
        self._lock_timeout_minutes = lock_timeout_minutes
        self._clock = clock

    def values(self, payload: LockReminderPayload, t: Translator) -> TemplateValues:
        left = self._minutes_left(payload.expires_at)
        idle = max(1, self._lock_timeout_minutes - left)
        return {
            "store": payload.store_name,
            "time_left": duration_phrase(t, left),
            "idle": duration_phrase(t, idle, approximate=True),
        }

    def keyboard(self, payload: LockReminderPayload, button_text: str) -> InlineKeyboardMarkup:
        return self._link.keyboard(button_text, task_id=payload.task_id)

    def _minutes_left(self, expires_at: datetime) -> int:
        seconds = (expires_at - self._clock()).total_seconds()
        return max(0, math.ceil(seconds / SECONDS_PER_MINUTE))
