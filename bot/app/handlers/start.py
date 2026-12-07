"""Команда /start: ссылка-приглашение (BOT-1.01, 1.06, 1.07, 1.08) и обычный запуск."""

import re

from aiogram import Router
from aiogram.filters import CommandObject, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.types import Message

from app.clients import BackendClient
from app.clients.models import InvitationStatus
from app.config import Settings
from app.config.constants import INVITATION_TOKEN_PATTERN
from app.handlers.entry import answer_without_invitation, ask_contact
from app.i18n import Msg, Translator
from app.keyboards import language_keyboard
from app.services.language_store import LanguageStore
from app.services.stranger_store import StrangerStore


async def cmd_start(
    message: Message,
    command: CommandObject,
    state: FSMContext,
    t: Translator,
    backend: BackendClient,
    language_store: LanguageStore,
    stranger_store: StrangerStore,
    settings: Settings,
) -> None:
    """`/start <токен>` — проверка приглашения; без токена или с негодным — по статусу."""
    user = message.from_user
    if user is None:
        return
    await state.clear()
    token = command.args or ""
    if re.fullmatch(INVITATION_TOKEN_PATTERN, token):
        check = await backend.check_invitation(token)
        if check.status is InvitationStatus.VALID:
            await ask_contact(message, state, t, token)
            if await language_store.get(user.id) is None:
                await message.answer(t(Msg.LANGUAGE_CHOOSE), reply_markup=language_keyboard())
            return
        if check.status in (InvitationStatus.EXPIRED, InvitationStatus.USED):
            hours = check.ttl_hours or settings.invitation_ttl_hours
            await message.answer(t(Msg.INVITE_EXPIRED, hours=hours))
            return
    await answer_without_invitation(message, user.id, t, backend, stranger_store, settings)


def build_router() -> Router:
    """Новый роутер модуля (роутер нельзя подключить к двум диспетчерам)."""
    router = Router(name="start")
    router.message.register(cmd_start, CommandStart())
    return router
