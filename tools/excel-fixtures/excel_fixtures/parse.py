"""Разбор листа корзины в нормализованные строки и записи JSON."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from .anomalies import Anomalies
from .layouts import Comp, Layout
from .sheet import Sheet, as_number, clean_text, iso_date

ROW_PI_SHAPE = re.compile(r"\$?[A-Z]{1,3}\$?\d+")  # адрес ячейки -> заглушка
PACK_COMMENT = re.compile(r"цена\s+за", re.IGNORECASE)


@dataclass
class CompCell:
    comp: Comp
    price: float | int | None
    price_formula: str | None
    price_text: str | None
    regular: float | int | None
    comment: str | None
    turnover: float | int | None
    row_pi: float | int | None
    row_pi_error: str | None
    row_pi_formula: str | None
    deviation: float | int | None

    @property
    def found(self) -> bool:
        return self.price is not None and self.price > 0


@dataclass
class SkuRow:
    excel_row: int
    sap: str
    name: str
    km: int | None
    group: str | None
    purchase: float | int | None
    qty: float | int
    our_price: float | int | None
    our_regular: float | int | None
    promo_until: str | None
    cells: dict[str, CompCell] = field(default_factory=dict)

    def our_price_for(self, comp: Comp, sheet: Sheet) -> float | int:
        if comp.our_price is None:
            return self.our_price or 0
        return sheet.number(comp.our_price, self.excel_row) or 0


def _km(val: Any) -> int | None:
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        return int(val)
    if isinstance(val, str) and val.strip().isdigit():
        return int(val.strip())
    return None


def _shape(formula: str) -> str:
    return ROW_PI_SHAPE.sub("c", formula)


def parse_rows(sh: Sheet, lay: Layout, an: Anomalies) -> list[SkuRow]:
    rows: list[SkuRow] = []
    seen: dict[str, int] = {}
    for r in range(lay.first_row, sh.max_row + 1):
        sap_raw = sh.value(lay.sap, r)
        if not isinstance(sap_raw, str) or not sap_raw.strip():
            continue
        sap = sap_raw.strip()
        raw_name = str(sh.value(lay.name, r) or "")
        name = clean_text(raw_name)
        if name != raw_name:
            an.add("name_whitespace", f"{lay.name}{r}", repr(raw_name))
        if sap in seen:
            an.add("duplicate_sap", f"{lay.sap}{r}", f"{sap} уже в строке {seen[sap]}")
        seen[sap] = r
        qty = sh.number(lay.qty, r)
        if qty is None:
            an.add("qty_not_number", f"{lay.qty}{r}", repr(sh.value(lay.qty, r)))
        group = sh.text(lay.group, r) if lay.group else None
        row = SkuRow(
            excel_row=r, sap=sap, name=name,
            km=_km(sh.value(lay.km, r)),
            group=group.lower() if group else None,
            purchase=sh.number(lay.purchase, r),
            qty=qty or 0,
            our_price=sh.number(lay.our_price, r),
            our_regular=None, promo_until=None,
        )
        if not row.our_price:
            an.add("our_price_missing", f"{lay.our_price}{r}", f"{sap}: {sh.value(lay.our_price, r)!r}")
        if lay.regular:
            reg = sh.number(lay.regular, r)
            row.our_regular = reg if reg and reg > 0 else None
        if lay.promo_until:
            row.promo_until = iso_date(sh.value(lay.promo_until, r))
        for comp in lay.comps:
            row.cells[comp.id] = _parse_cell(sh, lay, row, comp, an)
        rows.append(row)
    return rows


def _parse_cell(sh: Sheet, lay: Layout, row: SkuRow, comp: Comp, an: Anomalies) -> CompCell:
    r = row.excel_row
    pc = f"{comp.price}{r}"
    price_val = sh.value(comp.price, r)
    price = as_number(price_val)
    formula = sh.formula(comp.price, r)
    text: str | None = None
    if sh.is_error(comp.price, r):
        an.add("price_cell_error", pc, f"{price_val}")
    elif isinstance(price_val, str):
        text = price_val
        an.add("text_price", pc, f"{comp.id}: {price_val!r}")
    if formula and price is not None:
        an.add("price_formula", pc, f"{comp.id}: {formula} -> {price}")

    comment = sh.text(comp.comment, r)
    regular = sh.number(comp.regular, r) if comp.regular else None
    if regular is not None and regular <= 0:
        regular = None
    found = price is not None and price > 0
    if comment:
        if PACK_COMMENT.search(comment):
            an.add("pack_comment_with_price" if found else "pack_comment_without_price",
                   f"{comp.comment}{r}", f"{comp.id}: {comment!r}, цена={price_val!r}")
        if "отсутств" in comment.lower():
            an.add("not_found_comment_with_price" if found else "not_found_comment",
                   f"{comp.comment}{r}", f"{comp.id}: {comment!r}, цена={price_val!r}")
        if "промо" in comment.lower() and regular is None:
            an.add("promo_comment_without_regular_price", f"{comp.comment}{r}",
                   f"{comp.id}: {comment!r}")
    if price == 0:
        an.add("zero_price", pc, comp.id)

    our = row.our_price_for(comp, sh)
    tv = sh.value(comp.turnover, r)
    if sh.is_error(comp.turnover, r):
        an.add("turnover_error_with_price" if found else "turnover_error_without_price",
               f"{comp.turnover}{r}", f"{comp.id}: {tv}")
        turnover = None
    else:
        turnover = as_number(tv)
        expected = (price or 0) * row.qty
        if turnover is not None and abs(turnover - expected) > 0.01:
            an.add("turnover_differs_from_price_x_qty", f"{comp.turnover}{r}",
                   f"{comp.id}: Excel {turnover}, цена*объём {expected}")

    pi_formula = sh.formula(comp.pi, r)
    pi_err = str(sh.value(comp.pi, r)) if sh.is_error(comp.pi, r) else None
    row_pi = sh.number(comp.pi, r)
    if found and row_pi is not None and our:
        exact = our / price  # type: ignore[operator]
        if abs(row_pi - exact) > 0.0051:
            an.add("row_pi_value_differs", f"{comp.pi}{r}",
                   f"{comp.id}: Excel {row_pi}, точное {round(exact, 4)}")
    dev = sh.number(comp.deviation, r) if comp.deviation else None
    return CompCell(comp, price, formula, text, regular, comment, turnover,
                    row_pi, pi_err, pi_formula, dev)


def check_row_pi_formulas(rows: list[SkuRow], an: Anomalies) -> dict[str, dict[str, int]]:
    """Сводка форм формул PI по строкам: на конкурента и между конкурентами."""
    per_comp: dict[str, dict[str, int]] = {}
    for row in rows:
        for cid, cell in row.cells.items():
            if cell.row_pi_formula:
                shape = _shape(cell.row_pi_formula)
                per_comp.setdefault(cid, {}).setdefault(shape, 0)
                per_comp[cid][shape] += 1
    shapes = {s for d in per_comp.values() for s in d}
    for cid, d in per_comp.items():
        if len(d) > 1:
            an.add("row_pi_formula_inconsistent_within_competitor", cid, str(d))
    if len(shapes) > 1:
        an.add("row_pi_formula_differs_between_competitors", "—",
               "; ".join(f"{cid}: {d}" for cid, d in per_comp.items()))
    return per_comp


def cell_records(rows: list[SkuRow]) -> list[dict[str, Any]]:
    """competitor_prices.json: по записи на пару SKU x конкурент, где в ячейках что-то есть."""
    out: list[dict[str, Any]] = []
    for row in rows:
        for cid, c in row.cells.items():
            if c.price is None and c.regular is None and not c.comment and c.price_text is None:
                continue
            rec: dict[str, Any] = {
                "sap_code": row.sap,
                "competitor": cid,
                "shelf_price": c.price,
                "regular_price": c.regular,
                "comment": c.comment,
                "found": c.found,
            }
            if c.price_formula:
                rec["price_formula"] = c.price_formula
            if c.price_text is not None:
                rec["price_text"] = c.price_text
            if c.comp.deviation:
                rec["excel_deviation"] = c.deviation
            rec["excel_row_pi"] = c.row_pi
            if c.row_pi_error:
                rec["excel_row_pi_error"] = c.row_pi_error
            if c.row_pi_formula:
                rec["excel_row_pi_formula"] = c.row_pi_formula
            rec["excel_row"] = row.excel_row
            out.append(rec)
    return out
