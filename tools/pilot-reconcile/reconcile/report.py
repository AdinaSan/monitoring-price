"""Отчёт сверки: xlsx с тремя листами и краткая сводка в консоль."""

from pathlib import Path

from openpyxl import Workbook

from reconcile.compare import Reconciliation

PI_DIGITS = 5


def _pi(value: float | None) -> float | str:
    return round(value, PI_DIGITS) if value is not None else "—"


def _price(value: float | None) -> float | str:
    return value if value is not None else "не найден"


def write_report(result: Reconciliation, path: Path, system_name: str, excel_name: str) -> None:
    book = Workbook()
    pi_sheet = book.active
    if pi_sheet is None:
        raise RuntimeError("openpyxl не создал лист")
    pi_sheet.title = "PI по конкурентам"
    pi_sheet.append(
        [
            "Конкурент",
            f"PI система ({system_name})",
            f"PI Excel, пересчёт ({excel_name})",
            "PI Excel, в файле",
            "Разница",
            "Найдено SKU, система",
            "Найдено SKU, Excel",
            "Совпадает",
        ]
    )
    for line in result.pi:
        pi_diff = (
            round(line.system.pi - line.excel.pi, PI_DIGITS)
            if line.system.pi is not None and line.excel.pi is not None
            else "—"
        )
        pi_sheet.append(
            [
                line.competitor,
                _pi(line.system.pi),
                _pi(line.excel.pi),
                _pi(line.excel_in_file),
                pi_diff,
                f"{line.system.found} из {line.system.total}",
                f"{line.excel.found} из {line.excel.total}",
                "да" if line.matches else "НЕТ",
            ]
        )
    prices = book.create_sheet("Расхождения цен")
    prices.append(["Сап код", "Наименование SKU", "Чья цена", "Система", "Excel"])
    for diff in result.prices:
        prices.append(
            [diff.sap, diff.name, diff.competitor, _price(diff.system), _price(diff.excel)]
        )
    missing = book.create_sheet("SKU только в одном файле")
    missing.append(["Сап код", "Наименование SKU", "Есть только в"])
    for item in result.missing:
        missing.append([item.sap, item.name, item.only_in])
    for name in result.unmatched_competitors:
        missing.append(["", f"Конкурент без пары: {name}", ""])
    book.save(path)


def summary(result: Reconciliation) -> str:
    lines = ["PI по конкурентам:"]
    for line in result.pi:
        mark = "OK " if line.matches else "!! "
        lines.append(
            f"  {mark}{line.competitor}: система {_pi(line.system.pi)}, "
            f"Excel {_pi(line.excel.pi)} (в файле {_pi(line.excel_in_file)}), "
            f"найдено {line.system.found}/{line.excel.found} из {line.system.total}"
        )
    lines.append(f"Расхождений цен: {len(result.prices)}")
    lines.append(f"SKU только в одном файле: {len(result.missing)}")
    if result.unmatched_competitors:
        lines.append("Конкуренты без пары: " + ", ".join(result.unmatched_competitors))
    lines.append("Итог: совпадает" if result.clean else "Итог: есть расхождения")
    return "\n".join(lines)
