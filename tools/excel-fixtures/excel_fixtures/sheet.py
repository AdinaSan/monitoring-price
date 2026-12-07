"""Доступ к ячейкам: формулы и вычисленные значения одного листа."""

from __future__ import annotations

import re
import subprocess
import shutil
from datetime import date, datetime
from pathlib import Path
from typing import Any

import openpyxl
from openpyxl.utils import column_index_from_string
from openpyxl.worksheet.worksheet import Worksheet

SOFFICE_FALLBACK = "/Applications/LibreOffice.app/Contents/MacOS/soffice"


def convert_xlsb(src: Path, out_dir: Path, profile_dir: Path) -> Path:
    """Конвертирует .xlsb в .xlsx через LibreOffice headless; возвращает путь к xlsx."""
    soffice = shutil.which("soffice") or SOFFICE_FALLBACK
    out_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            soffice,
            f"-env:UserInstallation={profile_dir.resolve().as_uri()}",
            "--headless",
            "--convert-to",
            "xlsx",
            "--outdir",
            str(out_dir),
            str(src),
        ],
        check=True,
        capture_output=True,
    )
    return out_dir / (src.stem + ".xlsx")


class Sheet:
    """Лист в двух видах: формулы (data_only=False) и вычисленные значения (data_only=True)."""

    def __init__(self, formulas: Worksheet, values: Worksheet) -> None:
        self.f = formulas
        self.v = values
        self.max_row: int = formulas.max_row

    @classmethod
    def open(cls, path: Path, name: str) -> "Sheet":
        wf = openpyxl.load_workbook(path)
        wv = openpyxl.load_workbook(path, data_only=True)
        return cls(wf[name], wv[name])

    @property
    def title(self) -> str:
        return self.f.title

    @property
    def state(self) -> str:
        return self.f.sheet_state

    def formula(self, col: str, row: int) -> str | None:
        raw = self.f.cell(row, column_index_from_string(col)).value
        return raw if isinstance(raw, str) and raw.startswith("=") else None

    def raw(self, col: str, row: int) -> Any:
        """Значение как записано в файле (формула остаётся текстом '=...')."""
        return self.f.cell(row, column_index_from_string(col)).value

    def value(self, col: str, row: int) -> Any:
        """Вычисленное значение; ошибки Excel (#N/A, #DIV/0!) приходят строкой."""
        return self.v.cell(row, column_index_from_string(col)).value

    def is_error(self, col: str, row: int) -> bool:
        return self.v.cell(row, column_index_from_string(col)).data_type == "e"

    def number(self, col: str, row: int) -> float | int | None:
        return as_number(self.value(col, row))

    def text(self, col: str, row: int) -> str | None:
        val = self.value(col, row)
        if val is None or self.is_error(col, row):
            return None
        s = clean_text(str(val))
        return s or None


def as_number(val: Any) -> float | int | None:
    if isinstance(val, bool) or not isinstance(val, (int, float)):
        return None
    return clean_number(val)


def clean_number(val: float | int) -> float | int:
    """4790.0 -> 4790; шум плавающей точки отбрасываем до 12 знаков."""
    if isinstance(val, int):
        return val
    if float(val).is_integer():
        return int(val)
    return round(val, 12)


def clean_text(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\xa0", " ")).strip()


def iso_date(val: Any) -> str | None:
    if isinstance(val, datetime):
        return val.date().isoformat()
    if isinstance(val, date):
        return val.isoformat()
    return None
