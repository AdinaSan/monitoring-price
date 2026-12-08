"""`collection.summary` — итог сбора по маркету (шаблон `collection_summary`)."""

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, Field

from app.i18n import Translator
from app.services.outbox.handlers.base import TemplateHandler, TemplateValues
from app.services.templates import TemplateEvent


class CollectionSummaryPayload(BaseModel):
    """`payload` события `collection.summary` (контракт realtime-events.md)."""

    task_id: str | None = Field(
        default=None, description="Задание; в контракте не обязателен, боту не нужен"
    )
    store_name: str = Field(min_length=1)
    done: int = Field(ge=0, description="Внесено строк")
    total: int = Field(ge=0, description="Всего строк в задании")
    photos: int = Field(ge=0, description="Приложено фото")
    warnings: int = Field(ge=0, description="Предупреждений по ценам")


class CollectionSummaryHandler(TemplateHandler[CollectionSummaryPayload]):
    """Итог без кнопки; `done`, `total`, `photos`, `warnings` — просто числа."""

    payload_model = CollectionSummaryPayload
    template_event = TemplateEvent.COLLECTION_SUMMARY

    def values(self, payload: CollectionSummaryPayload, t: Translator) -> TemplateValues:
        return {
            "store": payload.store_name,
            "done": payload.done,
            "total": payload.total,
            "photos": payload.photos,
            "warnings": payload.warnings,
        }

    def keyboard(
        self, payload: CollectionSummaryPayload, button_text: str
    ) -> InlineKeyboardMarkup | None:
        return None
