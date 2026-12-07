"""Состояния FSM бота."""

from aiogram.fsm.state import State, StatesGroup


class Onboarding(StatesGroup):
    """Вход по приглашению."""

    waiting_contact = State()  # токен лежит в данных состояния под ключом TOKEN_KEY


TOKEN_KEY = "token"
