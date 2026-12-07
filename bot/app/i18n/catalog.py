"""Загрузка и проверка каталогов переводов из JSON-файлов."""

import json
import string
from functools import lru_cache
from pathlib import Path

from app.config.constants import SUPPORTED_LANGUAGES, Language
from app.i18n.keys import Msg

LOCALES_DIR = Path(__file__).parent / "locales"

type Catalog = dict[str, str]


class CatalogError(Exception):
    """Каталог переводов неполный или повреждён."""


def placeholders(template: str) -> frozenset[str]:
    """Имена `{параметров}` в шаблоне."""
    return frozenset(
        name for _, name, _, _ in string.Formatter().parse(template) if name is not None
    )


def load_catalog(language: Language, directory: Path = LOCALES_DIR) -> Catalog:
    """Читает `<язык>.json` как плоский словарь «ключ -> шаблон»."""
    raw = json.loads((directory / f"{language.value}.json").read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in raw.items()
    ):
        raise CatalogError(f"{language.value}.json: ожидается плоский словарь строк")
    return dict(raw)


def validate_catalogs(catalogs: dict[Language, Catalog]) -> None:
    """Все ключи `Msg` есть во всех языках, лишних нет, параметры совпадают с русским."""
    expected = {m.value for m in Msg}
    reference = catalogs[Language.RU]
    for language, catalog in catalogs.items():
        missing, extra = expected - catalog.keys(), catalog.keys() - expected
        if missing or extra:
            raise CatalogError(f"{language.value}: нет {sorted(missing)}, лишние {sorted(extra)}")
        for key in expected:
            if placeholders(catalog[key]) != placeholders(reference[key]):
                raise CatalogError(f"{language.value}: параметры «{key}» не совпадают с ru")


@lru_cache
def load_all_catalogs() -> dict[Language, Catalog]:
    """Загружает и проверяет все языки один раз на процесс."""
    catalogs = {language: load_catalog(language) for language in SUPPORTED_LANGUAGES}
    validate_catalogs(catalogs)
    return catalogs
