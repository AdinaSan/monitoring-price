"""Переводчик на один язык и выбор языка пользователя."""

from app.config.constants import Language
from app.i18n.catalog import Catalog, load_all_catalogs
from app.i18n.keys import Msg


class Translator:
    """Отдаёт тексты на выбранном языке; параметры подставляются через `{name}`."""

    def __init__(self, language: Language, catalog: Catalog) -> None:
        self.language = language
        self._catalog = catalog

    def __call__(self, key: Msg, **params: str | int) -> str:
        return self._catalog[key.value].format(**params)

    def raw(self, key: Msg) -> str:
        """Текст как есть, без подстановки `{…}` (для шаблонов с `{{переменными}}`)."""
        return self._catalog[key.value]


def get_translator(language: Language) -> Translator:
    """Переводчик для языка из общего проверенного каталога."""
    return Translator(language, load_all_catalogs()[language])


def parse_language(code: str | None) -> Language | None:
    """`ru`, `uz-Latn`, `en_US` -> поддерживаемый язык; иначе None."""
    if not code:
        return None
    primary = code.replace("_", "-").split("-", maxsplit=1)[0].lower()
    try:
        return Language(primary)
    except ValueError:
        return None


def resolve_language(stored: str | None, telegram_code: str | None, default: Language) -> Language:
    """Сохранённый выбор -> язык Telegram -> язык по умолчанию."""
    return parse_language(stored) or parse_language(telegram_code) or default
