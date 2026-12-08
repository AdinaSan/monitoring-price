"""Построение листов upd.xlsx для тестов: формат выгрузки системы и формат Excel-файла волны."""

from pathlib import Path

from openpyxl import Workbook

MAIN = [
    "КМ",
    "Сап код",
    "Наименование SKU",
    "Бренд",
    "Категория товара (группа товаров)",
    "Спецификация",
    "Розн цена Korzinka",
    "Цена без промо Korzinka",
    "Период действия промо (вкл-но)",
    "Объём продаж (посл 10дн)",
    "Закупочная цена",
    "Оборот Korzinka",
]
SYSTEM_BLOCK = [
    "Розн цена",
    "Цена без акции (*)",
    "Комментария (*)",
    "Ссылка к фото (*)",
    "Оборот конкурента",
    "PI конкурента",
]
PRICE_COL = 6
VOLUME_COL = 9

Price = float | str | None


def write_sheet(
    path: Path,
    competitors: list[str],
    rows: list[tuple[str, float, float, list[Price]]],
    *,
    excel_style: bool,
    pi_values: list[float | str | None] | None = None,
) -> Path:
    """Строки: (SAP, наша цена, объём, цены конкурентов); `excel_style` — заголовки эталона."""
    book = Workbook()
    sheet = book.active
    assert sheet is not None
    width = len(SYSTEM_BLOCK)
    top: list[object] = [*MAIN]
    sub: list[object] = [None] * len(MAIN)
    pi_row: list[object] = [None] * len(MAIN)
    for index, name in enumerate(competitors):
        top += [name] + [None] * (width - 1)
        block = [*SYSTEM_BLOCK]
        if excel_style:
            block[4], block[5] = f"Оборот Конкурента {name}", f"PI Конкурента {name}"
        sub += block
        value = pi_values[index] if pi_values else "=1/1"
        pi_row += [None] * (width - 1) + [value]
    sheet.append(top)
    sheet.append(sub)
    sheet.append(pi_row)
    for sap, price, volume, prices in rows:
        line: list[object] = [None] * len(MAIN)
        line[1], line[2], line[PRICE_COL], line[VOLUME_COL] = sap, f"SKU {sap}", price, volume
        for competitor_price in prices:
            line += [competitor_price] + [None] * (width - 1)
        sheet.append(line)
    book.save(path)
    return path
