"""Роутеры бота."""

from aiogram import Router

from app.handlers import contact, errors, language, start


def build_root_router() -> Router:
    """Корневой роутер со всеми хендлерами."""
    root = Router(name="root")
    root.include_routers(
        errors.build_router(),
        start.build_router(),
        contact.build_router(),
        language.build_router(),
    )
    return root
