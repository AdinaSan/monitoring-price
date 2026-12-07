"""`thanks.digest` — итог дня оператора в 19:00 (шаблон `thanks_digest`, BOT-4.04)."""

from aiogram.types import InlineKeyboardMarkup
from pydantic import BaseModel, Field

from app.i18n import Translator
from app.i18n.phrases import Unit, count_phrase
from app.services.outbox.handlers.base import TemplateHandler, TemplateValues
from app.services.templates import TemplateEvent


class ThanksDigestPayload(BaseModel):
    """`payload` события `thanks.digest` (контракт realtime-events.md)."""

    date: str = Field(min_length=1, description="Местная дата сводки, YYYY-MM-DD")
    accepted: int = Field(ge=0, description="Строк оператора, принятых офисом за день")
    thanks: int = Field(ge=1, description="Благодарностей офиса за день")


class ThanksDigestHandler(TemplateHandler[ThanksDigestPayload]):
    """«Сегодня офис принял 12 строк и сказал спасибо 3 раза» — без кнопки.

    Переменные шаблона: `accepted` («12 строк»), `thanks` («3 раза») в форме языка оператора.
    """

    payload_model = ThanksDigestPayload
    template_event = TemplateEvent.THANKS_DIGEST

    def values(self, payload: ThanksDigestPayload, t: Translator) -> TemplateValues:
        return {
            "accepted": count_phrase(t, Unit.ROW_ACCUSATIVE, payload.accepted),
            "thanks": count_phrase(t, Unit.TIMES, payload.thanks),
        }

    def keyboard(
        self, payload: ThanksDigestPayload, button_text: str
    ) -> InlineKeyboardMarkup | None:
        return None
