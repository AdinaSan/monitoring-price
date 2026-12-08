"""Командная строка: pilot-reconcile <выгрузка системы> <Excel волны> [--out отчёт.xlsx]."""

import argparse
import sys
from pathlib import Path

from reconcile.compare import Tolerances, reconcile
from reconcile.headers import norm
from reconcile.reader import read_workbook
from reconcile.report import summary, write_report

EXIT_CLEAN = 0
EXIT_DIFFERENCES = 1


def _aliases(pairs: list[str]) -> dict[str, str]:
    result: dict[str, str] = {}
    for pair in pairs:
        excel_name, sep, system_name = pair.partition("=")
        if not sep:
            raise SystemExit(f"--alias ждёт «Имя в Excel=Имя в системе», получено: {pair}")
        result[norm(excel_name)] = system_name.strip()
    return result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="pilot-reconcile",
        description="Сверка пилота: цены и PI из выгрузки системы против Excel-файла волны.",
    )
    parser.add_argument("system", type=Path, help="xlsx-выгрузка из системы (лист «Лист1»)")
    parser.add_argument("excel", type=Path, help="Excel-файл волны отдела ценообразования")
    parser.add_argument("--system-sheet", help="лист в выгрузке (по умолчанию первый с «Сап код»)")
    parser.add_argument("--excel-sheet", help="лист в Excel-файле")
    parser.add_argument(
        "--out", type=Path, default=Path("сверка.xlsx"), help="куда записать отчёт xlsx"
    )
    parser.add_argument("--price-tolerance", type=float, default=0.0, help="допуск цены, сум")
    parser.add_argument("--pi-tolerance", type=float, default=0.0005, help="допуск PI")
    parser.add_argument(
        "--alias",
        action="append",
        default=[],
        help="пара конкурентов с разными названиями: «Имя в Excel=Имя в системе»",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    system = read_workbook(args.system, args.system_sheet)
    excel = read_workbook(args.excel, args.excel_sheet)
    result = reconcile(
        system, excel, Tolerances(args.price_tolerance, args.pi_tolerance), _aliases(args.alias)
    )
    write_report(result, args.out, args.system.name, args.excel.name)
    print(summary(result))
    print(f"Отчёт: {args.out}")
    return EXIT_CLEAN if result.clean else EXIT_DIFFERENCES


if __name__ == "__main__":
    sys.exit(main())
