"""Чтение листа волны в формате upd.xlsx: выгрузка системы и Excel-файл отдела ценообразования."""

from collections.abc import Sequence
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.worksheet.worksheet import Worksheet

from reconcile import headers as h
from reconcile.model import SkuRow, WaveSheet

Cell = object


def _number(value: Cell) -> float | None:
    """Цена или объём: число больше нуля; текст («Товар отсутствует»), 0 и пусто — нет значения."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value) if value > 0 else None


def _find_header_row(rows: Sequence[tuple[Cell, ...]]) -> int:
    for index, row in enumerate(rows[: h.HEADER_SCAN_ROWS]):
        if any(h.norm(cell) == h.SAP for cell in row):
            return index
    raise ValueError("Не найдена строка заголовков с колонкой «Сап код»")


def _blocks(top: tuple[Cell, ...], sub: tuple[Cell, ...]) -> dict[str, tuple[int, int | None]]:
    """Конкурент → (колонка цены, колонка PI); блок — там, где под названием «Розн цена»."""
    starts = [
        (index, str(cell).strip())
        for index, cell in enumerate(top)
        if h.norm(cell)
        and h.norm(cell) not in h.NOT_COMPETITORS
        and not h.is_volume(h.norm(cell))
        and index < len(sub)
        and h.norm(sub[index]) == h.BLOCK_PRICE
    ]
    blocks: dict[str, tuple[int, int | None]] = {}
    for position, (start, name) in enumerate(starts):
        end = starts[position + 1][0] if position + 1 < len(starts) else len(sub)
        pi_col = next(
            (col for col in range(start, end) if h.norm(sub[col]).startswith(h.PI_PREFIX)), None
        )
        blocks[name] = (start, pi_col)
    return blocks


def _column(top: tuple[Cell, ...], wanted: str, *, prefix: bool = False) -> int:
    for index, cell in enumerate(top):
        text = h.norm(cell)
        if text == wanted or (prefix and text.startswith(wanted)):
            return index
    raise ValueError(f"Нет колонки «{wanted}»")


def read_sheet(worksheet: Worksheet, source: str) -> WaveSheet:
    rows = [tuple(row) for row in worksheet.iter_rows(values_only=True)]
    header = _find_header_row(rows)
    top, sub = rows[header], rows[header + 1] if header + 1 < len(rows) else ()
    sap_col, name_col = _column(top, h.SAP), _column(top, h.NAME)
    our_col = _column(top, h.OUR_PRICE)
    volume_col = _column(top, h.VOLUME_PREFIX, prefix=True)
    blocks = _blocks(top, sub)
    pi_row = rows[header + 2] if header + 2 < len(rows) else ()
    file_pi = {
        name: _number(pi_row[pi_col]) if pi_col is not None and pi_col < len(pi_row) else None
        for name, (_, pi_col) in blocks.items()
    }
    skus: dict[str, SkuRow] = {}
    for row in rows[header + 3 :]:
        sap = str(row[sap_col]).strip() if sap_col < len(row) and row[sap_col] is not None else ""
        if not sap:
            continue
        skus[sap] = SkuRow(
            sap=sap,
            name=str(row[name_col] or "").strip(),
            our_price=_number(row[our_col]),
            volume=_number(row[volume_col]),
            competitor_prices={
                name: _number(row[price_col]) if price_col < len(row) else None
                for name, (price_col, _) in blocks.items()
            },
        )
    return WaveSheet(source=source, competitors=list(blocks), rows=skus, file_pi=file_pi)


def read_workbook(path: Path, sheet: str | None = None) -> WaveSheet:
    """Лист с данными: указанный или первый с колонкой «Сап код»; формулы — сохранённые значения."""
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        names = [sheet] if sheet else workbook.sheetnames
        for name in names:
            try:
                return read_sheet(workbook[name], f"{path.name} · {name}")
            except ValueError:
                if sheet:
                    raise
        raise ValueError(f"{path.name}: нет листа с колонкой «Сап код»")
    finally:
        workbook.close()
