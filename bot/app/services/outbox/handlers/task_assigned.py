"""`task.assigned` — «Новое задание» (шаблон `new_task`)."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, Field

from app.i18n import Translator
from app.i18n.formatting import format_datetime, more_stores
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.base import TemplateHandler, TemplateValues
from app.services.templates import TemplateEvent, TemplateStore

MAX_TASK_ID_LENGTH = 500
ISO_WEEK_SEPARATOR = "-W"
STORE_LINE_SEPARATOR = " — "
# Волна закрывается в полночь: показываем последнюю минуту сбора («30 дек, 23:59»).
LAST_MINUTE = timedelta(minutes=1)


def display_wave(wave_number: str) -> str:
    """Номер волны для текста: «2026-W51» → «51», как в макете («волну 45»); иное — как есть."""
    _, separator, week = wave_number.partition(ISO_WEEK_SEPARATOR)
    return str(int(week)) if separator and week.isdigit() else wave_number


class TaskRef(BaseModel):
    """Задание оператора: маркет волны."""

    task_id: str = Field(pattern=r"^[A-Za-z0-9_-]+$", max_length=MAX_TASK_ID_LENGTH)
    store_name: str = Field(min_length=1)


class TaskAssignedPayload(BaseModel):
    """`payload` события `task.assigned` (контракт realtime-events.md)."""

    wave_number: str = Field(min_length=1, description="Номер волны, например 2026-W51")
    basket_name: str = Field(min_length=1)
    deadline: datetime
    tasks: list[TaskRef] = Field(min_length=1)


class TaskAssignedHandler(TemplateHandler[TaskAssignedPayload]):
    """Одно сообщение на оператора на волну; одно задание — кнопка ведёт сразу на него.

    Переменные шаблона: `wave`; `stores` — по строке «Сеть · Маркет — Корзина» на задание;
    `deadline` — последняя минута сбора в часовом поясе отображения, на языке оператора.
    """

    payload_model = TaskAssignedPayload
    template_event = TemplateEvent.NEW_TASK

    def __init__(
        self, templates: TemplateStore, *, link: MiniAppLink, max_listed: int, tz: ZoneInfo
    ) -> None:
        super().__init__(templates)
        self._link = link
        self._max_listed = max_listed
        self._tz = tz

    def values(self, payload: TaskAssignedPayload, t: Translator) -> TemplateValues:
        return {
            "wave": display_wave(payload.wave_number),
            "stores": self._store_lines(payload, t),
            "deadline": format_datetime(t, payload.deadline - LAST_MINUTE, self._tz),
        }

    def keyboard(self, payload: TaskAssignedPayload, button_text: str) -> InlineKeyboardMarkup:
        task_id = payload.tasks[0].task_id if len(payload.tasks) == 1 else None
        return self._link.keyboard(button_text, task_id)

    def _store_lines(self, payload: TaskAssignedPayload, t: Translator) -> str:
        shown = payload.tasks[: self._max_listed]
        lines = [f"{task.store_name}{STORE_LINE_SEPARATOR}{payload.basket_name}" for task in shown]
        rest = len(payload.tasks) - len(shown)
        if rest > 0:
            lines.append(more_stores(t, rest))
        return "\n".join(lines)
