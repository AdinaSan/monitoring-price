"""Основа обработчиков типов уведомлений: проверка payload и сборка сообщения."""

from abc import ABC, abstractmethod
from collections.abc import Mapping

import structlog
from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, ValidationError

from app.i18n import Translator
from app.services.outbox.models import (
    DeadReason,
    OutboxEvent,
    OutgoingMessage,
    PermanentDeliveryError,
)
from app.services.templates import (
    NotificationTemplate,
    TemplateEvent,
    TemplateStore,
    render_template,
)

log = structlog.get_logger(__name__)

type TemplateValues = Mapping[str, str | int]


class OutboxHandler(ABC):
    """Один тип уведомления = подкласс с моделью payload и `render`, плюс шаблон события."""

    @abstractmethod
    async def build(self, event: OutboxEvent, t: Translator) -> OutgoingMessage | None:
        """Собирает сообщение; `None` — уведомление выключено в админке, слать нечего.

        Неверный payload — `PermanentDeliveryError(INVALID_PAYLOAD)`.
        """


class TemplateHandler[P: BaseModel](OutboxHandler):
    """Обработчик с типизированным payload и текстом из шаблона админки.

    Подкласс задаёт `payload_model`, `template_event`, `values` (переменные шаблона) и
    `keyboard` (кнопка Mini App; вызывается, только если у шаблона есть кнопка).
    """

    payload_model: type[P]
    template_event: TemplateEvent

    def __init__(self, templates: TemplateStore) -> None:
        self._templates = templates

    async def build(self, event: OutboxEvent, t: Translator) -> OutgoingMessage | None:
        try:
            payload = self.payload_model.model_validate(event.payload)
        except ValidationError as exc:
            raise PermanentDeliveryError(DeadReason.INVALID_PAYLOAD, str(exc)) from exc
        template = await self._templates.get(self.template_event)
        if template is None or not template.is_enabled:
            log.info(
                "outbox_template_disabled", event_id=event.id, template=self.template_event.value
            )
            return None
        return self._compose(template, payload, t)

    def _compose(
        self, template: NotificationTemplate, payload: P, t: Translator
    ) -> OutgoingMessage:
        language = t.language
        text = render_template(template.body[language], self.values(payload, t))
        keyboard = self.keyboard(payload, template.button[language]) if template.button else None
        return OutgoingMessage(text=text, reply_markup=keyboard)

    @abstractmethod
    def values(self, payload: P, t: Translator) -> TemplateValues:
        """Значения `{{переменных}}` шаблона; числа с существительными — уже в нужной форме."""

    @abstractmethod
    def keyboard(self, payload: P, button_text: str) -> InlineKeyboardMarkup | None:
        """Клавиатура с кнопкой `button_text`; `None` — без кнопки."""
