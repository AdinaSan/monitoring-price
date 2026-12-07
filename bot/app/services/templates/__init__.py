"""Шаблоны уведомлений из админки: модели, подстановка переменных, кеш."""

from app.services.templates.models import NotificationTemplate, TemplateEvent, TemplatesResponse
from app.services.templates.render import render_template
from app.services.templates.store import TemplateStore

__all__ = [
    "NotificationTemplate",
    "TemplateEvent",
    "TemplateStore",
    "TemplatesResponse",
    "render_template",
]
