import re

import pytest

from app.config.constants import SUPPORTED_LANGUAGES, Language
from app.i18n import Msg, get_translator, parse_language, resolve_language
from app.i18n.catalog import CatalogError, load_all_catalogs, placeholders, validate_catalogs


def test_all_keys_in_all_locales() -> None:
    catalogs = load_all_catalogs()
    assert set(catalogs) == set(SUPPORTED_LANGUAGES)
    for catalog in catalogs.values():
        assert set(catalog) == {m.value for m in Msg}
        assert all(text.strip() for text in catalog.values())


def test_validate_detects_missing_key() -> None:
    catalogs = {lang: dict(c) for lang, c in load_all_catalogs().items()}
    del catalogs[Language.UZ][Msg.MENU_TASKS.value]
    with pytest.raises(CatalogError, match="uz"):
        validate_catalogs(catalogs)


def test_validate_detects_placeholder_mismatch() -> None:
    catalogs = {lang: dict(c) for lang, c in load_all_catalogs().items()}
    catalogs[Language.EN][Msg.LANGUAGE_CHANGED.value] = "Language changed"
    with pytest.raises(CatalogError, match=r"language\.changed"):
        validate_catalogs(catalogs)


def test_placeholders() -> None:
    assert placeholders("Hi {name}, wave {wave}") == {"name", "wave"}


def test_translate_with_params() -> None:
    assert get_translator(Language.EN)(Msg.UNIT_ROW_FEW, count=2) == "2 rows"
    assert "Дилноза" in get_translator(Language.RU)(Msg.INVITE_WELCOME, name="Дилноза", wave=45)


def test_uzbek_uses_the_new_alphabet() -> None:
    """Ö Ğ Ş Ç вместо Oʻ, Gʻ, Sh, Ch (12.2026); тутуқ белгиси — ʼ (U+02BC)."""
    for text in load_all_catalogs()[Language.UZ].values():
        plain = re.sub(r"\{[a-z_]+\}|\{\{[a-z_]+\}\}", "", text)
        assert not re.search(r"[ʻ'’‘`]", text), text
        assert not re.search(r"[sScC][hH]", plain), text
    joined = " ".join(load_all_catalogs()[Language.UZ].values())
    assert re.search(r"[ÖöĞğŞşÇç]", joined)
    assert "ʼ" in joined  # ʼ: maʼlumot


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        ("ru", Language.RU),
        ("uz-Latn", Language.UZ),
        ("en_US", Language.EN),
        ("de", None),
        (None, None),
    ],
)
def test_parse_language(code: str | None, expected: Language | None) -> None:
    assert parse_language(code) is expected


def test_resolve_language_priority() -> None:
    assert resolve_language("uz", "en", Language.RU) is Language.UZ
    assert resolve_language(None, "en-GB", Language.RU) is Language.EN
    assert resolve_language(None, "de", Language.UZ) is Language.UZ
    assert resolve_language("xx", None, Language.EN) is Language.EN


def test_no_user_facing_literals_in_handlers_and_keyboards() -> None:
    """Тексты только через `Msg`: в строковых литералах хендлеров нет кириллицы."""
    import ast
    import re
    from pathlib import Path

    root = Path(__file__).parent.parent / "app"
    cyrillic = re.compile("[А-Яа-яЁё]")
    for path in [*(root / "handlers").glob("*.py"), *(root / "keyboards").glob("*.py")]:
        tree = ast.parse(path.read_text(encoding="utf-8"))
        docstrings = {
            id(node.body[0].value)
            for node in ast.walk(tree)
            if isinstance(node, ast.Module | ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef)
            and node.body
            and isinstance(node.body[0], ast.Expr)
        }
        for node in ast.walk(tree):
            if (
                isinstance(node, ast.Constant)
                and isinstance(node.value, str)
                and id(node) not in docstrings
            ):
                assert not cyrillic.search(node.value), f"{path.name}: {node.value!r}"
