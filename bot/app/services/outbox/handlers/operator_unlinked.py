"""`operator.unlinked` — офис отвязал Telegram оператора («Отвязать Telegram», BE-1.14).

Системное сообщение без шаблона в админке и без выключателя: оператор должен узнать, что доступ
закрыт. Всё нужное (`telegram_id`, `language`) уже в записи outbox, поэтому `payload` пустой.
"""

from app.i18n import Msg, Translator
from app.services.outbox.handlers.base import OutboxHandler
from app.services.outbox.models import OutboxEvent, OutgoingMessage


class OperatorUnlinkedHandler(OutboxHandler):
    """Текст «доступ закрыт офисом» на языке оператора, без кнопок."""

    async def build(self, event: OutboxEvent, t: Translator) -> OutgoingMessage | None:
        return OutgoingMessage(text=t(Msg.UNLINKED_NOTICE))
