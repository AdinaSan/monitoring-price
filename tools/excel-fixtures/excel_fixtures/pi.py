"""Пересчёт PI и сверка с вычисленными значениями Excel."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from .anomalies import Anomalies
from .layouts import Comp, Layout
from .parse import SkuRow
from .sheet import Sheet, clean_number

TOLERANCE = 0.005
FORMULA_TEXT = (
    "PI = SUMIF(оборот конкурента > 0; наш оборот) / SUMIF(оборот конкурента > 0), "
    "оборот = цена x объём продаж; цена конкурента 0/пусто = товар не найден"
)
SUMIF_RE = re.compile(
    r'SUMIF\(\$?([A-Z]+)\$?(\d+):\$?[A-Z]+\$?(\d+),">0",\$?([A-Z]+)\$?\d+:\$?[A-Z]+\$?\d+\)'
)
RANGE_RE = re.compile(r"\$?[A-Z]+\$?(\d+):\$?[A-Z]+\$?(\d+)")


def calc_pi(rows: list[SkuRow], comp: Comp, sh: Sheet, lo: int | None = None,
            hi: int | None = None) -> dict[str, Any]:
    num = den = 0.0
    found = total = 0
    for r in rows:
        if (lo is not None and r.excel_row < lo) or (hi is not None and r.excel_row > hi):
            continue
        total += 1
        price = r.cells[comp.id].price
        if price is not None and price > 0 and r.qty > 0:
            found += 1
            num += r.our_price_for(comp, sh) * r.qty
            den += price * r.qty
    return {
        "found": found, "total": total,
        "our_turnover_found": clean_number(round(num, 4)),
        "competitor_turnover": clean_number(round(den, 4)),
        "pi": round(num / den, 12) if den > 0 else None,
    }


def _diff(ours: float | None, excel: float | None) -> float | None:
    if ours is None or excel is None:
        return None
    return round(ours - excel, 12)


def _same(ours: float | None, excel: float | None, err: str | None) -> bool:
    """Совпадение: оба значения не определены (Excel-ошибка и нет знаменателя) или |diff| <= 0,005."""
    if excel is None:
        return ours is None and err is not None
    return ours is not None and abs(ours - excel) <= TOLERANCE


def overall_pi(rows: list[SkuRow], lay: Layout, sh: Sheet, header_row: int | None = None) -> list[dict[str, Any]]:
    header_row = header_row or lay.pi_row
    out = []
    for comp in lay.comps:
        formula = sh.formula(comp.pi, header_row)
        excel = sh.number(comp.pi, header_row)
        err = str(sh.value(comp.pi, header_row)) if sh.is_error(comp.pi, header_row) else None
        m = SUMIF_RE.search(formula or "")
        lo, hi = (int(m.group(2)), int(m.group(3))) if m else (None, None)
        all_rows = calc_pi(rows, comp, sh)
        in_range = calc_pi(rows, comp, sh, lo, hi)
        out.append({
            "competitor": comp.id,
            "pi_cell": f"{comp.pi}{header_row}",
            "excel_formula": formula,
            "excel_value": excel,
            "excel_error": err,
            "excel_row_range": [lo, hi] if m else None,
            "excel_numerator_column": m.group(4) if m else None,
            "our_all_rows": all_rows,
            "our_pi_all_rows": all_rows["pi"],
            "diff_all_rows": _diff(all_rows["pi"], excel),
            "match_all_rows": _same(all_rows["pi"], excel, err),
            "our_pi_excel_range": in_range["pi"],
            "diff_excel_range": _diff(in_range["pi"], excel),
            "match_excel_range": _same(in_range["pi"], excel, err),
        })
    return out


def group_pi(rows: list[SkuRow], lay: Layout, sh: Sheet) -> list[dict[str, Any]]:
    """PI по группам dry/non-food/fresh (наш расчёт; эталона Excel в листе нет)."""
    out = []
    groups = sorted({r.group for r in rows if r.group})
    for g in groups:
        sub = [r for r in rows if r.group == g]
        for comp in lay.comps:
            res = calc_pi(sub, comp, sh)
            out.append({"group": g, "competitor": comp.id, "excel_value": None,
                        "our_pi": res["pi"], "found": res["found"], "total": res["total"]})
    return out


def check_stale_ranges(sh: Sheet, lay: Layout, rows: list[SkuRow], an: Anomalies) -> None:
    """Формулы шапки (строки 2-10), чьи диапазоны не доходят до последней строки данных или выходят за неё."""
    last = max(r.excel_row for r in rows)
    for r in range(2, lay.first_row + 8):
        for cell in sh.f[r]:
            val = cell.value
            if not (isinstance(val, str) and val.startswith("=")):
                continue
            for m in RANGE_RE.finditer(val):
                start, end = int(m.group(1)), int(m.group(2))
                if start == lay.first_row and end != last:
                    an.add("stale_range", cell.coordinate,
                           f"диапазон {start}:{end}, данные до строки {last}: {val[:120]}")
                    break
                if start != lay.first_row and end > last and end - last <= 3:
                    an.add("stale_range", cell.coordinate,
                           f"диапазон {start}:{end} выходит за данные (последняя строка {last}): {val[:120]}")
                    break


PERIOD_RE = re.compile(r"(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})")


def check_period(sh: Sheet, lay: Layout, ref: date | None, rows: list[SkuRow], an: Anomalies) -> str | None:
    header = sh.text(lay.period_header, 1) if lay.period_header else None
    m = PERIOD_RE.search(header or "")
    if m and ref:
        end = date(ref.year, int(m.group(4)), int(m.group(3)))
        if end > ref:
            end = date(ref.year - 1, end.month, end.day)
        gap = (ref - end).days
        if gap > 14:
            an.add("sales_period_header_stale", f"{lay.period_header}1",
                   f"период «{header}», дата файла {ref}: разрыв {gap} дн. (в ТЗ — 10 дней перед волной)")
    return header
