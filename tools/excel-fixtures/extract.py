"""Извлекает эталонные данные из Excel отдела ценообразования в JSON-фикстуры.

Запуск: uv run python -I extract.py [--src docs] [--out backend/test/fixtures/excel]
Нужен LibreOffice (soffice) для конвертации .xlsb.
"""

from __future__ import annotations

import argparse
import sys
import tempfile
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # -I убирает каталог скрипта из sys.path

from excel_fixtures import layouts as L  # noqa: E402
from excel_fixtures.dataset import (  # noqa: E402
    dump, first_price_extras, load_dataset, sheet_meta, write_common,
)
from excel_fixtures.sheet import Sheet, convert_xlsb  # noqa: E402
from excel_fixtures.upd import describe  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
KVI_FILE = "Таблица_PI_по_корзинке_ЯН KVI 04.11.2026.xlsb"
FP_FILE = "First Price 12.11.2026 Ташкент.xlsb"
UPD_FILE = "upd.xlsx"
REFERENCE_FILE = "Эталон файла мониторинга upd.xlsx"


def print_report(title: str, pi: list[dict]) -> None:
    print(f"\n{title}")
    print(f"{'competitor':<12}{'excel':>10}{'ours(all)':>11}{'diff':>9}{'ours(range)':>12}{'diff':>9}  ok")
    for p in pi:
        ex = p["excel_value"] if p["excel_value"] is not None else p["excel_error"]
        f = lambda v: "-" if v is None else f"{v:.4f}"  # noqa: E731
        print(f"{p['competitor']:<12}{(f(ex) if not isinstance(ex, str) else ex):>10}"
              f"{f(p['our_pi_all_rows']):>11}{f(p['diff_all_rows']):>9}"
              f"{f(p['our_pi_excel_range']):>12}{f(p['diff_excel_range']):>9}  "
              f"{'OK' if p['match_all_rows'] else 'DIFF'}/{'OK' if p['match_excel_range'] else 'DIFF'}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=ROOT / "docs")
    ap.add_argument("--out", type=Path, default=ROOT / "backend/test/fixtures/excel")
    args = ap.parse_args()
    src, out = args.src, args.out

    with tempfile.TemporaryDirectory(prefix="excel-fixtures-") as tmp_s:
        tmp = Path(tmp_s)
        (tmp / "in").mkdir()
        for name, short in ((KVI_FILE, "kvi"), (FP_FILE, "fp")):
            (tmp / "in" / f"{short}.xlsb").write_bytes((src / name).read_bytes())
        kvi_x = convert_xlsb(tmp / "in" / "kvi.xlsb", tmp / "out", tmp / "profile")
        fp_x = convert_xlsb(tmp / "in" / "fp.xlsb", tmp / "out", tmp / "profile")

        # --- KVI: апрельский архив (группы, КМ) ---
        arch_sh = Sheet.open(kvi_x, L.KVI_ARCHIVE.sheet)
        a_rows, a_an, a_info = load_dataset(arch_sh, L.KVI_ARCHIVE, None)
        a_meta = sheet_meta(arch_sh, KVI_FILE, a_info["period_header"], a_info["row_pi_formula_shapes"],
                            "Апрельская волна (объём 29.03-07.04), скрытый лист. Медианы в листе нет, только PI к сетям; "
                            "разреза PI по группам в листе нет — группы посчитаны нами.")
        a_pi = write_common(out / "kvi-2026-04-archive", arch_sh, L.KVI_ARCHIVE, a_rows, a_an, a_meta,
                            with_groups_pi=True)
        groups = {r.sap: r.group for r in a_rows if r.group}

        # --- KVI: основная волна ---
        main_sh = Sheet.open(kvi_x, L.KVI_MAIN.sheet)
        m_rows, m_an, m_info = load_dataset(main_sh, L.KVI_MAIN, date(2026, 11, 4))
        matched = sum(1 for r in m_rows if r.sap in groups)
        m_meta = sheet_meta(main_sh, KVI_FILE, m_info["period_header"], m_info["row_pi_formula_shapes"],
                            "Актуальная волна: видимый лист, РМ до 2026-11-05, файл от 04.11.2026. "
                            "group взята сопоставлением по SAP с листом «KVI Медиана», где совпало; иначе null. "
                            "km — колонка A без заголовка (по аналогии с «КМ» в других листах).")
        m_meta["group_matched_by_sap"] = matched
        write_common(out / "kvi-2026-11-04", main_sh, L.KVI_MAIN, m_rows, m_an, m_meta, groups)

        # --- First Price ---
        fp_sh = Sheet.open(fp_x, L.FIRST_PRICE.sheet)
        f_rows, f_an, f_info = load_dataset(fp_sh, L.FIRST_PRICE, date(2026, 11, 12))
        extra = first_price_extras(out / "first-price-2026-11-12", fp_sh, f_rows, f_an)
        f_meta = sheet_meta(fp_sh, FP_FILE, f_info["period_header"], f_info["row_pi_formula_shapes"],
                            "PI сетей считается от «Текущей цены» (F); PI базаров — от цены нашего парного магазина "
                            "(G/H/I) и его оборота (K/L/M). Колонок «без акции» у конкурентов нет.")
        f_meta.update(extra)
        write_common(out / "first-price-2026-11-12", fp_sh, L.FIRST_PRICE, f_rows, f_an, f_meta)

        # --- Эталон upd (xlsx, конвертация не нужна) ---
        ref_x = tmp / "in" / "reference.xlsx"
        ref_x.write_bytes((src / REFERENCE_FILE).read_bytes())
        ref_sh = Sheet.open(ref_x, L.REFERENCE_UPD.sheet)
        r_rows, r_an, r_info = load_dataset(ref_sh, L.REFERENCE_UPD, date(2026, 12, 7))
        r_meta = sheet_meta(ref_sh, REFERENCE_FILE, r_info["period_header"], r_info["row_pi_formula_shapes"],
                            "Эталон от отдела ценообразования (07.12.2026): шаблон upd, 101 SKU, Havas и Baraka. "
                            "Итоговые PI в строке 3. Категория в колонке E названием, «Спецификация» (F) везде "
                            "«Товар к товару». Fairy 450 мл у Baraka — цена за 500 мл без пересчёта (Q-47).")
        write_common(out / "reference-upd", ref_sh, L.REFERENCE_UPD, r_rows, r_an, r_meta)

    dump(out / "upd-template.json", describe(src / UPD_FILE))

    import json
    for d, title in (("kvi-2026-11-04", "KVI 2026-11-04 (лист «KVI »)"),
                     ("kvi-2026-04-archive", "KVI архив (лист «KVI Медиана»)"),
                     ("first-price-2026-11-12", "First Price 2026-11-12"),
                     ("reference-upd", "Эталон upd 2026-12-07")):
        pi = json.loads((out / d / "expected_pi.json").read_text(encoding="utf-8"))
        print_report(f"{title}, SKU={pi['sku_count']}", pi["overall"])
    print(f"\nГотово: {out}")


if __name__ == "__main__":
    main()
