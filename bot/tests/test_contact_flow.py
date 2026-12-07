"""Контакт: свой/чужой, ручной ввод, исходы активации, тишина вне ожидания."""

from unittest.mock import AsyncMock

import pytest
from aiogram.fsm.context import FSMContext
from aiogram.types import Contact, ReplyKeyboardRemove

from app.clients.models import ActivationRequest, ActivationResult, ActivationStatus
from app.config.constants import Language
from app.handlers.contact import on_contact, on_manual_phone
from app.i18n import Msg, get_translator
from app.services.phone import normalize_phone
from app.states import TOKEN_KEY, Onboarding
from tests.conftest import MINI_APP_URL, USER_ID, make_message, make_settings

T = get_translator(Language.UZ)


async def waiting(fsm: FSMContext) -> None:
    await fsm.set_state(Onboarding.waiting_contact)
    await fsm.update_data({TOKEN_KEY: "tok"})


def own_contact(phone: str = "998901234567") -> Contact:
    return Contact(phone_number=phone, first_name="Dilnoza", user_id=USER_ID)


async def test_own_contact_is_sent_to_backend_and_activates(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    await waiting(fsm)
    backend.activate.return_value = ActivationResult(
        status=ActivationStatus.ACTIVATED, operator_name="Дилноза", wave=45
    )
    message = make_message(contact=own_contact())
    await on_contact(message, fsm, T, backend, make_settings())
    backend.activate.assert_awaited_once_with(
        ActivationRequest(
            token="tok", telegram_id=USER_ID, phone="+998901234567", language=Language.UZ
        )
    )
    assert message.answer.await_args.args[0] == T(Msg.INVITE_WELCOME, name="Дилноза", wave=45)
    button = message.answer.await_args.kwargs["reply_markup"].inline_keyboard[0][0]
    assert button.web_app.url == MINI_APP_URL
    assert button.text == T(Msg.INVITE_TASKS_BUTTON)
    assert await fsm.get_state() is None


async def test_activation_without_wave_uses_neutral_welcome(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    await waiting(fsm)
    backend.activate.return_value = ActivationResult(status=ActivationStatus.ACTIVATED)
    message = make_message(contact=own_contact())
    await on_contact(message, fsm, T, backend, make_settings())
    assert message.answer.await_args.args[0] == T(Msg.INVITE_WELCOME_NO_WAVE, name="Dilnoza")


async def test_foreign_contact_is_rejected_without_backend_call(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    await waiting(fsm)
    foreign = Contact(phone_number="998901111111", first_name="X", user_id=USER_ID + 1)
    no_user_id = Contact(phone_number="998901111111", first_name="X")
    for contact in (foreign, no_user_id):
        message = make_message(contact=contact)
        await on_contact(message, fsm, T, backend, make_settings())
        message.answer.assert_awaited_once_with(T(Msg.INVITE_FOREIGN_CONTACT))
    backend.activate.assert_not_awaited()
    assert await fsm.get_state() == Onboarding.waiting_contact.state


async def test_manual_phone_explains_button(fsm: FSMContext) -> None:
    await waiting(fsm)
    message = make_message("+998 90 123 45 67")
    await on_manual_phone(message, T)
    message.answer.assert_awaited_once_with(T(Msg.INVITE_MANUAL_NUMBER))


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (ActivationStatus.PHONE_MISMATCH, Msg.INVITE_MISMATCH),
        (ActivationStatus.REVOKED, Msg.REVOKED_MESSAGE),
    ],
)
async def test_negative_results(
    backend: AsyncMock, fsm: FSMContext, status: ActivationStatus, expected: Msg
) -> None:
    await waiting(fsm)
    backend.activate.return_value = ActivationResult(status=status)
    message = make_message(contact=own_contact())
    await on_contact(message, fsm, T, backend, make_settings())
    assert message.answer.await_args.args[0] == T(expected)
    assert isinstance(message.answer.await_args.kwargs["reply_markup"], ReplyKeyboardRemove)
    assert await fsm.get_state() is None


@pytest.mark.parametrize(
    "status", [ActivationStatus.INVITATION_EXPIRED, ActivationStatus.INVITATION_USED]
)
async def test_expired_or_used_on_activation(
    backend: AsyncMock, fsm: FSMContext, status: ActivationStatus
) -> None:
    await waiting(fsm)
    backend.activate.return_value = ActivationResult(status=status)
    message = make_message(contact=own_contact())
    await on_contact(message, fsm, T, backend, make_settings())
    assert message.answer.await_args.args[0] == T(Msg.INVITE_EXPIRED, hours=72)
    assert await fsm.get_state() is None


def test_normalize_phone() -> None:
    assert normalize_phone("998901234567") == "+998901234567"
    assert normalize_phone("+998 (90) 123-45-67") == "+998901234567"
