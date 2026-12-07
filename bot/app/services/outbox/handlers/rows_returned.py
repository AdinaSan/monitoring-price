"""`rows.returned` — офис вернул строки на доработку (шаблон `row_returned`, BOT-4.02)."""

from enum import StrEnum
from typing import Final

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, Field

from app.i18n import Msg, Translator
from app.i18n.phrases import Unit, count_phrase
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.base import TemplateHandler, TemplateValues
from app.services.templates import TemplateEvent, TemplateStore

DETAILS_SEPARATOR: Final = "\n"


class ReturnReason(StrEnum):
    """Причина возврата — как `ReturnReason` бэкенда."""

    PHOTO = "photo"
    PRICE = "price"
    ANALOG = "analog"
    OTHER = "other"


_REASON_MESSAGES: Final[dict[ReturnReason, Msg]] = {
    ReturnReason.PHOTO: Msg.RETURN_REASON_PHOTO,
    ReturnReason.PRICE: Msg.RETURN_REASON_PRICE,
    ReturnReason.ANALOG: Msg.RETURN_REASON_ANALOG,
    ReturnReason.OTHER: Msg.RETURN_REASON_OTHER,
}


class ReturnedRow(BaseModel):
    row_id: str = Field(min_length=1)
    sku_name: str = Field(min_length=1)
    reason: ReturnReason
    comment: str | None = None


class RowsReturnedPayload(BaseModel):
    """`payload` события `rows.returned` (контракт realtime-events.md)."""

    task_id: str = Field(min_length=1)
    store_name: str = Field(min_length=1)
    count: int = Field(ge=1, description="Сколько строк вернули")
    rows: list[ReturnedRow] = Field(min_length=1)


class RowsReturnedHandler(TemplateHandler[RowsReturnedPayload]):
    """«Вернули на доработку 2 строки в «Makro»» + что исправить по строкам; кнопка — в маркет.

    Переменные шаблона: `store`, `rows` («2 строки» в форме языка), `details` — по строке на SKU:
    «• Молоко — уточнить цену: комментарий»; больше `max_listed` — «…и ещё N строк».
    """

    payload_model = RowsReturnedPayload
    template_event = TemplateEvent.ROW_RETURNED

    def __init__(self, templates: TemplateStore, *, link: MiniAppLink, max_listed: int) -> None:
        super().__init__(templates)
        self._link = link
        self._max_listed = max_listed

    def values(self, payload: RowsReturnedPayload, t: Translator) -> TemplateValues:
        return {
            "store": payload.store_name,
            "rows": count_phrase(t, Unit.ROW_ACCUSATIVE, payload.count),
            "details": self._details(payload.rows, t),
        }

    def keyboard(self, payload: RowsReturnedPayload, button_text: str) -> InlineKeyboardMarkup:
        return self._link.keyboard(button_text, task_id=payload.task_id)

    def _details(self, rows: list[ReturnedRow], t: Translator) -> str:
        lines = [self._line(row, t) for row in rows[: self._max_listed]]
        hidden = len(rows) - self._max_listed
        if hidden > 0:
            lines.append(t(Msg.RETURN_MORE, rows=count_phrase(t, Unit.ROW, hidden)))
        return DETAILS_SEPARATOR.join(lines)

    @staticmethod
    def _line(row: ReturnedRow, t: Translator) -> str:
        reason = t(_REASON_MESSAGES[row.reason])
        comment = (row.comment or "").strip()
        if comment:
            return t(Msg.RETURN_LINE_COMMENT, sku=row.sku_name, reason=reason, comment=comment)
        return t(Msg.RETURN_LINE, sku=row.sku_name, reason=reason)
