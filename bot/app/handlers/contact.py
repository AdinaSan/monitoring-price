"""Ожидание контакта: свой контакт (BOT-1.02…1.05, 1.07, 1.08) и номер, набранный вручную."""

from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.types import Message, ReplyKeyboardRemove

from app.clients import BackendClient
from app.clients.models import ActivationRequest, ActivationResult, ActivationStatus
from app.config import Settings
from app.i18n import Msg, Translator
from app.keyboards import tasks_keyboard
from app.services.phone import normalize_phone
from app.states import TOKEN_KEY, Onboarding


async def on_contact(
    message: Message,
    state: FSMContext,
    t: Translator,
    backend: BackendClient,
    settings: Settings,
) -> None:
    """Принимает только собственный контакт и отдаёт его бэкенду на сверку."""
    user, contact = message.from_user, message.contact
    if user is None or contact is None:
        return
    if contact.user_id != user.id:
        await message.answer(t(Msg.INVITE_FOREIGN_CONTACT))
        return
    data = await state.get_data()
    result = await backend.activate(
        ActivationRequest(
            token=str(data.get(TOKEN_KEY, "")),
            telegram_id=user.id,
            phone=normalize_phone(contact.phone_number),
            language=t.language,
        )
    )
    await state.clear()
    await _reply_to_result(message, t, result, user.first_name, settings)


async def on_manual_phone(message: Message, t: Translator) -> None:
    """Номер набран текстом: объясняем, что нужна кнопка."""
    await message.answer(t(Msg.INVITE_MANUAL_NUMBER))


async def _reply_to_result(
    message: Message,
    t: Translator,
    result: ActivationResult,
    fallback_name: str,
    settings: Settings,
) -> None:
    remove = ReplyKeyboardRemove()
    match result.status:
        case ActivationStatus.ACTIVATED:
            name = result.operator_name or fallback_name
            if result.wave is None:
                text = t(Msg.INVITE_WELCOME_NO_WAVE, name=name)
            else:
                text = t(Msg.INVITE_WELCOME, name=name, wave=result.wave)
            await message.answer(text, reply_markup=tasks_keyboard(t, str(settings.mini_app_url)))
        case ActivationStatus.PHONE_MISMATCH:
            await message.answer(t(Msg.INVITE_MISMATCH), reply_markup=remove)
        case ActivationStatus.INVITATION_EXPIRED | ActivationStatus.INVITATION_USED:
            text = t(Msg.INVITE_EXPIRED, hours=settings.invitation_ttl_hours)
            await message.answer(text, reply_markup=remove)
        case ActivationStatus.REVOKED:
            await message.answer(t(Msg.REVOKED_MESSAGE), reply_markup=remove)


def build_router() -> Router:
    """Новый роутер модуля (роутер нельзя подключить к двум диспетчерам)."""
    router = Router(name="contact")
    router.message.register(on_contact, Onboarding.waiting_contact, F.contact)
    router.message.register(
        on_manual_phone, Onboarding.waiting_contact, F.text, ~F.text.startswith("/")
    )
    return router
