from pathlib import Path

import pytest

from reconcile.cli import EXIT_CLEAN, EXIT_DIFFERENCES, main
from reconcile.compare import Tolerances, reconcile
from reconcile.pi import compute_pi
from reconcile.reader import read_workbook
from tests.workbooks import write_sheet

ROWS: list[tuple[str, float, float, list[float | str | None]]] = [
    ("101", 8000, 50, [9000, 8500]),
    ("102", 6000, 60, [6000, "Товар отсутствует"]),
    ("103", 7000, 70, [6000, 0]),
]


@pytest.fixture
def system_file(tmp_path: Path) -> Path:
    return write_sheet(tmp_path / "system.xlsx", ["Havas", "Baraka"], ROWS, excel_style=False)


def test_reads_system_export_and_computes_spec_example(system_file: Path) -> None:
    sheet = read_workbook(system_file)
    assert sheet.competitors == ["Havas", "Baraka"]
    assert sheet.file_pi == {"Havas": None, "Baraka": None}
    havas = compute_pi(sheet, "Havas")
    assert havas.pi == pytest.approx(1_250_000 / 1_230_000)
    assert (havas.found, havas.total) == (3, 3)
    assert compute_pi(sheet, "Baraka").found == 1


def test_identical_files_in_both_formats_reconcile_clean(tmp_path: Path, system_file: Path) -> None:
    excel = write_sheet(
        tmp_path / "excel.xlsx",
        ["Havas", "Baraka"],
        [
            (sap, price, volume, [p if p != "Товар отсутствует" else 0 for p in prices])
            for sap, price, volume, prices in ROWS
        ],
        excel_style=True,
        pi_values=[1.0163, 0.9412],
    )
    result = reconcile(read_workbook(system_file), read_workbook(excel), Tolerances(), {})
    assert result.clean
    assert [line.excel_in_file for line in result.pi] == [1.0163, 0.9412]


def test_reports_price_pi_and_sku_differences(tmp_path: Path, system_file: Path) -> None:
    excel = write_sheet(
        tmp_path / "excel.xlsx",
        ["havas ", "Baraka"],
        [("101", 8000, 50, [9900, 8500]), ("102", 6100, 60, [6000, 0]), ("104", 5000, 10, [1, 1])],
        excel_style=True,
    )
    result = reconcile(read_workbook(system_file), read_workbook(excel), Tolerances(), {})
    assert not result.clean
    assert {(d.sap, d.competitor, d.system, d.excel) for d in result.prices} == {
        ("101", "Havas", 9000, 9900),
        ("102", "Korzinka", 6000, 6100),
    }
    assert {(m.sap, m.only_in) for m in result.missing} == {("103", "система"), ("104", "Excel")}
    # Baraka: в Excel лишний SKU 104 — найдено 2 против 1, PI не совпадает
    assert [line.matches for line in result.pi] == [False, False]


def test_price_tolerance_and_competitor_alias(tmp_path: Path, system_file: Path) -> None:
    excel = write_sheet(
        tmp_path / "excel.xlsx",
        ["Хавас", "Baraka"],
        [
            (sap, price, volume, [p + 5 if isinstance(p, int) and p else 0 for p in prices])
            for sap, price, volume, prices in ROWS
        ],
        excel_style=True,
    )
    loose = reconcile(
        read_workbook(system_file),
        read_workbook(excel),
        Tolerances(price=10, pi=0.01),
        {"хавас": "Havas"},
    )
    assert loose.clean
    assert not reconcile(read_workbook(system_file), read_workbook(excel), Tolerances(), {}).clean


def test_cli_writes_report_and_exit_code(tmp_path: Path, system_file: Path) -> None:
    report = tmp_path / "report.xlsx"
    assert main([str(system_file), str(system_file), "--out", str(report)]) == EXIT_CLEAN
    assert report.exists()
    other = write_sheet(tmp_path / "other.xlsx", ["Havas"], ROWS[:1], excel_style=True)
    assert main([str(system_file), str(other), "--out", str(report)]) == EXIT_DIFFERENCES
