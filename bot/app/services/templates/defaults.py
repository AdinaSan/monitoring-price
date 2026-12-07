"""Встроенные шаблоны: зеркало backend `telegram-defaults.ts`, тексты — в locales бота.

Используются, пока бэкенд ни разу не отдал шаблоны (первый запуск, бэкенд недоступен), и для
событий, которых нет в ответе бэкенда.
"""

from typing import Final

from app.config.constants import SUPPORTED_LANGUAGES, Language
from app.i18n import Msg, get_translator
from app.services.templates.models import NotificationTemplate, TemplateEvent, TemplatesResponse

BUILTIN_VERSION: Final = "builtin"

# событие -> (ключ текста, ключ кнопки или None, переменные)
_BUILTIN: Final[dict[TemplateEvent, tuple[Msg, Msg | None, list[str]]]] = {
    TemplateEvent.NEW_TASK: (
        Msg.TEMPLATE_NEW_TASK_BODY,
        Msg.TEMPLATE_NEW_TASK_BUTTON,
        ["wave", "stores", "deadline"],
    ),
    TemplateEvent.LOCK_EXPIRY_REMINDER: (
        Msg.TEMPLATE_LOCK_REMINDER_BODY,
        Msg.TEMPLATE_LOCK_REMINDER_BUTTON,
        ["store", "time_left", "idle"],
    ),
    TemplateEvent.COLLECTION_SUMMARY: (
        Msg.TEMPLATE_COLLECTION_SUMMARY_BODY,
        None,
        ["store", "done", "total", "photos", "warnings"],
    ),
    TemplateEvent.ROW_RETURNED: (
        Msg.TEMPLATE_ROW_RETURNED_BODY,
        Msg.TEMPLATE_ROW_RETURNED_BUTTON,
        ["store", "rows", "details"],
    ),
    TemplateEvent.THANKS_DIGEST: (
        Msg.TEMPLATE_THANKS_DIGEST_BODY,
        None,
        ["accepted", "thanks"],
    ),
}


def _localized(key: Msg) -> dict[Language, str]:
    return {lang: get_translator(lang).raw(key) for lang in SUPPORTED_LANGUAGES}


def builtin_template(event: TemplateEvent) -> NotificationTemplate | None:
    """Шаблон по умолчанию для события или None, если у бота его нет."""
    spec = _BUILTIN.get(event)
    if spec is None:
        return None
    body, button, variables = spec
    return NotificationTemplate(
        event=event.value,
        is_enabled=True,
        variables=variables,
        body=_localized(body),
        button=_localized(button) if button else None,
    )


def builtin_templates() -> TemplatesResponse:
    """Все встроенные шаблоны одним набором."""
    items = [tpl for event in _BUILTIN if (tpl := builtin_template(event)) is not None]
    return TemplatesResponse(version=BUILTIN_VERSION, items=items)
