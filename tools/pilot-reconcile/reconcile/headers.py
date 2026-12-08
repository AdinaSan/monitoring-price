"""Заголовки листа upd.xlsx: как в `exports/domain/sheet-texts.ts` бэкенда и в эталоне."""

import re

SAP = "сап код"
NAME = "наименование sku"
OUR_PRICE = "розн цена korzinka"
VOLUME_PREFIX = "объём продаж"
BLOCK_PRICE = "розн цена"
PI_PREFIX = "pi"

# Колонки основной части и статистики — не названия конкурентов.
NOT_COMPETITORS = frozenset(
    {
        "км",
        SAP,
        NAME,
        "бренд",
        "категория товара (группа товаров)",
        "спецификация",
        OUR_PRICE,
        "цена без промо korzinka",
        "период действия промо (вкл-но)",
        "закупочная цена",
        "оборот korzinka",
        "медиана рынка",
        "мин. цена конкурентов",
        "макс. цена конкурентов",
    }
)

HEADER_SCAN_ROWS = 10
_SPACES = re.compile(r"\s+")


def norm(value: object) -> str:
    """Текст ячейки для сравнения: без регистра, лишних пробелов, «ё» как в шаблоне."""
    if value is None:
        return ""
    text = _SPACES.sub(" ", str(value)).strip().lower()
    return text.replace("объем", "объём")


def is_volume(header: str) -> bool:
    return header.startswith(VOLUME_PREFIX)
