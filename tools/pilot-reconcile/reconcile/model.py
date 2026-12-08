"""Данные листа мониторинга в формате upd.xlsx: строки SKU и цены по конкурентам."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class SkuRow:
    """Строка SKU: наша цена, вес (объём продаж) и цены конкурентов (`None` — не найден)."""

    sap: str
    name: str
    our_price: float | None
    volume: float | None
    competitor_prices: dict[str, float | None] = field(default_factory=dict)


@dataclass(frozen=True)
class WaveSheet:
    """Лист волны: конкуренты в порядке файла, строки по коду SAP и PI, записанный в самом файле."""

    source: str
    competitors: list[str]
    rows: dict[str, SkuRow]
    file_pi: dict[str, float | None]


@dataclass(frozen=True)
class PiResult:
    """PI к конкуренту по формуле ТЗ и покрытие: найдено SKU из всех строк."""

    pi: float | None
    found: int
    total: int
