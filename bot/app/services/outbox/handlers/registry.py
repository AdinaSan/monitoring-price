"""Реестр обработчиков: новый тип = одна строка здесь + класс обработчика + шаблон события."""

from collections.abc import Mapping
from zoneinfo import ZoneInfo

from app.config import Settings
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.base import OutboxHandler
from app.services.outbox.handlers.collection_summary import CollectionSummaryHandler
from app.services.outbox.handlers.lock_reminder import LockReminderHandler
from app.services.outbox.handlers.operator_unlinked import OperatorUnlinkedHandler
from app.services.outbox.handlers.rows_returned import RowsReturnedHandler
from app.services.outbox.handlers.task_assigned import TaskAssignedHandler
from app.services.outbox.handlers.thanks_digest import ThanksDigestHandler
from app.services.outbox.models import OutboxType
from app.services.templates import TemplateStore


def build_registry(settings: Settings, templates: TemplateStore) -> Mapping[str, OutboxHandler]:
    """Тип -> обработчик."""
    link = MiniAppLink(
        mini_app_url=str(settings.mini_app_url),
        direct_link=str(settings.mini_app_direct_link) if settings.mini_app_direct_link else None,
    )
    cfg = settings.outbox
    return {
        OutboxType.TASK_ASSIGNED: TaskAssignedHandler(
            templates,
            link=link,
            max_listed=cfg.bot_outbox_max_listed_stores,
            tz=ZoneInfo(settings.display_timezone),
        ),
        OutboxType.LOCK_REMINDER: LockReminderHandler(
            templates, link=link, lock_timeout_minutes=cfg.bot_lock_timeout_minutes
        ),
        OutboxType.COLLECTION_SUMMARY: CollectionSummaryHandler(templates),
        OutboxType.ROWS_RETURNED: RowsReturnedHandler(
            templates, link=link, max_listed=cfg.bot_outbox_max_listed_rows
        ),
        OutboxType.THANKS_DIGEST: ThanksDigestHandler(templates),
        OutboxType.OPERATOR_UNLINKED: OperatorUnlinkedHandler(),
    }
