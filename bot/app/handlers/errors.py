"""Сбой бэкенда: короткое сообщение вместо молчаливого падения."""

import structlog
from aiogram import Router
from aiogram.filters import ExceptionTypeFilter
from aiogram.types import ErrorEvent

from app.clients import BackendError
from app.i18n import Msg, Translator

log = structlog.get_logger(__name__)


async def on_backend_error(event: ErrorEvent, t: Translator) -> bool:
    """Логирует и отвечает «Что-то пошло не так»; обновление считается обработанным."""
    log.error("backend_error", error=repr(event.exception), exc_info=event.exception)
    update = event.update
    if update.message is not None:
        await update.message.answer(t(Msg.ERROR_GENERIC))
    elif update.callback_query is not None:
        await update.callback_query.answer(t(Msg.ERROR_GENERIC), show_alert=True)
    return True


def build_router() -> Router:
    """Новый роутер модуля (роутер нельзя подключить к двум диспетчерам)."""
    router = Router(name="errors")
    router.errors.register(on_backend_error, ExceptionTypeFilter(BackendError))
    return router
