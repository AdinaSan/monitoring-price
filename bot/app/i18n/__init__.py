"""Локализация бота: RU, UZ (латиница), EN."""

from app.i18n.keys import Msg
from app.i18n.translator import Translator, get_translator, parse_language, resolve_language

__all__ = ["Msg", "Translator", "get_translator", "parse_language", "resolve_language"]
