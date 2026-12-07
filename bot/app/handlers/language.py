"""Выбор языка: /language и нажатие на кнопку языка (BOT-1.09)."""

import structlog
from aiogram import Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message

from app.clients import BackendClient, BackendError
from app.clients.models import UserState
from app.config.constants import LANGUAGE_LABELS
from app.i18n import Msg, Translator, get_translator
from app.keyboards import LanguageCallback, contact_keyboard, language_keyboard
from app.services.language_store import LanguageStore
from app.states import Onboarding

log = structlog.get_logger(__name__)


async def cmd_language(
    message: Message, state: FSMContext, t: Translator, backend: BackendClient
) -> None:
    """Показывает кнопки языков тем, кто в системе или проходит вход; посторонним — тишина."""
    user = message.from_user
    if user is None:
        return
    if await state.get_state() != Onboarding.waiting_contact.state:
        status = await backend.get_user_status(user.id)
        if status.state is UserState.UNKNOWN:
            return
    await message.answer(t(Msg.LANGUAGE_CHOOSE), reply_markup=language_keyboard())


async def pick_language(
    query: CallbackQuery,
    callback_data: LanguageCallback,
    state: FSMContext,
    language_store: LanguageStore,
    backend: BackendClient,
) -> None:
    """Сохраняет язык (Redis и бэкенд) и подтверждает на новом языке.

    Если человек ещё ждёт контакт, приглашение повторяется на выбранном языке.
    """
    language = callback_data.code
    await language_store.set(query.from_user.id, language)
    try:
        await backend.save_language(query.from_user.id, language)
    except BackendError:
        # Выбор уже сохранён в Redis; бэкенд получит язык вместе с активацией.
        log.warning("language_sync_failed", telegram_id=query.from_user.id, exc_info=True)
    t = get_translator(language)
    if isinstance(query.message, Message):
        await query.message.edit_text(t(Msg.LANGUAGE_CHANGED, language=LANGUAGE_LABELS[language]))
        if await state.get_state() == Onboarding.waiting_contact.state:
            await query.message.answer(t(Msg.INVITE_HELLO), reply_markup=contact_keyboard(t))
    await query.answer()


def build_router() -> Router:
    """Новый роутер модуля (роутер нельзя подключить к двум диспетчерам)."""
    router = Router(name="language")
    router.message.register(cmd_language, Command("language"))
    router.callback_query.register(pick_language, LanguageCallback.filter())
    return router
