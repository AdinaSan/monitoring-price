"""Подстановка `{{переменных}}` в текст шаблона."""

import re
from collections.abc import Mapping
from typing import Final

PLACEHOLDER: Final = re.compile(r"\{\{\s*([a-z][a-z0-9_]*)\s*\}\}")


def render_template(body: str, values: Mapping[str, str | int]) -> str:
    """`{{ name }}` -> значение; неизвестное имя -> пустая строка.

    Один проход: значения не обрабатываются повторно, поэтому `{{…}}` в названии маркета
    не превращается в подстановку.
    """
    return PLACEHOLDER.sub(lambda match: str(values.get(match.group(1), "")), body)
