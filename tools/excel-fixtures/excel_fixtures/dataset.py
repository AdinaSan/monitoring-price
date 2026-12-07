"""Сборка JSON-набора одной корзины."""

from __future__ import annotations

import json
import re
from datetime import date
from pathlib import Path
from typing import Any

from . import layouts as L
from .anomalies import Anomalies
from .layouts import Layout
from .parse import SkuRow, cell_records, check_row_pi_formulas, parse_rows
from .pi import FORMULA_TEXT, TOLERANCE, check_period, check_stale_ranges, group_pi, overall_pi
from .sheet import Sheet, clean_text

STORE_CODE = re.compile(r"[KК]\s?\d{3}")
CYRILLIC_K = "К"


def dump(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_dataset(sh: Sheet, lay: Layout, ref: date | None) -> tuple[list[SkuRow], Anomalies, dict[str, Any]]:
    an = Anomalies()
    rows = parse_rows(sh, lay, an)
    patterns = check_row_pi_formulas(rows, an)
    check_stale_ranges(sh, lay, rows, an)
    header = check_period(sh, lay, ref, rows, an)
    return rows, an, {"period_header": header, "row_pi_formula_shapes": patterns}


def competitors_json(sh: Sheet, lay: Layout) -> list[dict[str, Any]]:
    out = []
    for i, c in enumerate(lay.comps):
        rec: dict[str, Any] = {
            "id": c.id,
            "name": sh.text(c.price, 1) or sh.text(c.comment, 1),
            "kind": c.kind,
            "excel_columns": {"price": c.price, "regular_price": c.regular, "comment": c.comment,
                              "turnover": c.turnover, "pi": c.pi},
        }
        if lay.sheet == L.FIRST_PRICE.sheet:
            from openpyxl.utils import get_column_letter, column_index_from_string
            col = get_column_letter(column_index_from_string(L.FP_EN_LABEL_START) + i)
            rec["name_en_helper_label"] = sh.text(col, L.FP_EN_LABEL_ROW)
        out.append(rec)
    return out


def write_common(out: Path, sh: Sheet, lay: Layout, rows: list[SkuRow], an: Anomalies,
                 meta: dict[str, Any], groups: dict[str, str] | None = None,
                 with_groups_pi: bool = False) -> list[dict[str, Any]]:
    skus = []
    for r in rows:
        group = r.group if r.group else (groups or {}).get(r.sap)
        skus.append({"sap_code": r.sap, "name": r.name, "km": r.km, "group": group,
                     "purchase_price": r.purchase, "excel_row": r.excel_row})
    dump(out / "skus.json", skus)
    dump(out / "basket_items.json", [
        {"sap_code": r.sap, "sales_qty": r.qty, "our_price": r.our_price,
         "our_regular_price": r.our_regular, "our_promo_until": r.promo_until} for r in rows])
    dump(out / "competitors.json", competitors_json(sh, lay))
    prices = cell_records(rows)
    dump(out / "competitor_prices.json", prices)
    pi = {
        "formula": FORMULA_TEXT,
        "report_tolerance": TOLERANCE,
        "source_sheet": lay.sheet,
        "data_rows": [rows[0].excel_row, rows[-1].excel_row],
        "sku_count": len(rows),
        "overall": overall_pi(rows, lay, sh),
    }
    if with_groups_pi:
        pi["groups_our_calculation_only"] = group_pi(rows, lay, sh)
    dump(out / "expected_pi.json", pi)
    dump(out / "anomalies.json", an.to_json())
    meta = {**meta, "sku_count": len(rows), "competitor_count": len(lay.comps),
            "competitor_price_records": len(prices),
            "found_prices": sum(1 for p in prices if p["found"]),
            "anomaly_counts": an.counts()}
    dump(out / "meta.json", meta)
    return prices


def normalize_store(text: str) -> tuple[str, bool]:
    m = STORE_CODE.search(text)
    if not m:
        return "", False
    raw = m.group(0).replace(" ", "")
    return raw.replace(CYRILLIC_K, "K"), CYRILLIC_K in raw


def first_price_extras(out: Path, sh: Sheet, rows: list[SkuRow], an: Anomalies) -> dict[str, Any]:
    prices = [{"sap_code": r.sap, "store_code": code, "price": sh.number(col, r.excel_row)}
              for r in rows for code, col in L.FP_STORE_PRICE_COLS.items()]
    dump(out / "our_store_prices.json", prices)
    pairs = []
    for cid, col in L.FP_STORE_HEADER_COLS.items():
        header = sh.text(col, 1) or ""
        code, cyr = normalize_store(header)
        if cyr:
            an.add("cyrillic_store_code", f"{col}1", header)
        comp = next(c for c in L.FIRST_PRICE.comps if c.id == cid)
        pairs.append({"bazaar": cid, "bazaar_header": sh.text(comp.price, 1),
                      "our_store_code": code, "our_price_column": comp.our_price,
                      "pair_header": header})
    dump(out / "store_pairs.json", pairs)
    rec = []
    for col, who in L.FP_RECOMMENDED_COLS.items():
        for r in rows:
            val = sh.number(col, r.excel_row)
            if val is not None:
                rec.append({"sap_code": r.sap, "scope": who, "price": val, "excel_column": col})
    if rec:
        dump(out / "recommended_prices.json", rec)
    total = sh.number("BQ", 2)
    if total is not None and total != len(rows):
        an.add("hardcoded_total", "BQ2", f"«Total number of SKUs» = {total}, реальных строк {len(rows)}")
    return {"recommended_prices_filled": len(rec),
            "recommended_columns": {c: sh.text(c, 1) for c in L.FP_RECOMMENDED_COLS}}


def sheet_meta(sh: Sheet, source: str, period: str | None, shapes: dict[str, Any], note: str) -> dict[str, Any]:
    return {"source_file": source, "sheet": sh.title, "sheet_state": sh.state,
            "sales_period_header": period, "row_pi_formula_shapes": shapes, "note": clean_text(note)}
