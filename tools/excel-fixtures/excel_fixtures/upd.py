"""Описание структуры шаблона выгрузки upd.xlsx."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import openpyxl
from openpyxl.utils import get_column_letter

from .sheet import iso_date

HEADER_ROWS = (1, 2)
FIRST_DATA_ROW = 4
SUMMARY_ROW = 3
ROW_REF = re.compile(r"(?<![A-Za-z$])(\$?[A-Z]{1,2})(\d+)\b")


def normalize(formula: str, row: int) -> str:
    """Подставляет {row} вместо номера текущей строки, чтобы формулы строк сравнивались."""
    return ROW_REF.sub(lambda m: f"{m.group(1)}{{row}}" if int(m.group(2)) == row else m.group(0), formula)


def describe(path: Path) -> dict[str, Any]:
    wf = openpyxl.load_workbook(path)
    wv = openpyxl.load_workbook(path, data_only=True)
    ws, wsv = wf.active, wv.active
    last = max(r for r in range(FIRST_DATA_ROW, ws.max_row + 1) if ws.cell(r, 2).value)
    columns = []
    for c in range(1, ws.max_column + 1):
        letter = get_column_letter(c)
        top = ws.cell(1, c).value
        sub = ws.cell(2, c).value
        data = [ws.cell(r, c).value for r in range(FIRST_DATA_ROW, last + 1)]
        filled = [v for v in data if v is not None]
        if not filled and top is None and sub is None:
            continue
        formulas = {normalize(v, FIRST_DATA_ROW + i) for i, v in enumerate(data)
                    if isinstance(v, str) and v.startswith("=")}
        sample = next((v for v in filled if not (isinstance(v, str) and v.startswith("="))), None)
        columns.append({
            "column": letter,
            "header_top": top.strip() if isinstance(top, str) else top,
            "header_sub": sub.strip() if isinstance(sub, str) else sub,
            "filled_rows": len(filled),
            "row_formula": sorted(formulas)[0] if formulas else None,
            "row_formula_variants": len(formulas),
            "sample_value": iso_date(sample) or sample,
        })
    sentinels = {
        "price_without_promo_H": sorted({str(wsv.cell(r, 8).value) for r in range(FIRST_DATA_ROW, last + 1)}),
        "promo_period_I": sorted({iso_date(wsv.cell(r, 9).value) or str(wsv.cell(r, 9).value)
                                  for r in range(FIRST_DATA_ROW, last + 1)}),
    }
    return {
        "source_file": path.name,
        "sheet": ws.title,
        "dimensions": ws.dimensions,
        "merged_cells": sorted(str(m) for m in ws.merged_cells.ranges),
        "header_rows": list(HEADER_ROWS),
        "summary_row": SUMMARY_ROW,
        "first_data_row": FIRST_DATA_ROW,
        "last_data_row": last,
        "prefilled_sku_count": last - FIRST_DATA_ROW + 1,
        "korzinka_columns": "A-L: КМ, SAP, наименование, бренд, категория, спецификация, цена Korzinka, "
                            "цена без промо, период промо, объём продаж (10 дней), закупка, оборот",
        "competitor_block": {
            "width": 6,
            "starts": ["M", "S"],
            "fields": ["Розн цена", "Цена без акции (*)", "Комментарий (*)", "Ссылка к фото (*)",
                       "Оборот конкурента", "PI конкурента"],
            "note": "(*) — при наличии данных; блок повторяется для каждого конкурента, "
                    "заголовок «Конкурента X/Y» — заглушка с именем сети",
        },
        "summary_pi_formulas": {
            get_column_letter(c): ws.cell(SUMMARY_ROW, c).value
            for c in range(1, ws.max_column + 1)
            if isinstance(ws.cell(SUMMARY_ROW, c).value, str)
        },
        "sentinels": sentinels,
        "columns": columns,
        "notes": [
            "H = #N/A и I = 9999-12-31 — маркеры «нет акции» в предзаполненных строках",
            "PI строки в шаблоне считается без округления: наш оборот / оборот конкурента",
            "Колонки конкурентов пусты: шаблон ждёт заполнения",
        ],
    }
