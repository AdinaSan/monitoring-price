"""Пересчитывает сводку прогресса в Tasks/README.md по статусам задач.

Запуск: python3 Tasks/progress.py
"""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

TASKS_DIR = Path(__file__).resolve().parent
README = TASKS_DIR / "README.md"
START_MARK = "<!-- progress:start -->"
END_MARK = "<!-- progress:end -->"

PROJECTS: tuple[tuple[str, str], ...] = (
    ("common.md", "Общее"),
    ("backend.md", "Бэкенд"),
    ("admin.md", "Админка"),
    ("web-app.md", "Mini App"),
    ("bot.md", "Бот"),
)
STATUSES: tuple[str, ...] = ("✅", "🔄", "⬜", "⛔", "💬")
TASK_ROW = re.compile(r"^\|\s*[A-Z]+-\d+\.\d+\s*\|")


def count_statuses(path: Path) -> Counter[str]:
    counts: Counter[str] = Counter()
    for line in path.read_text(encoding="utf-8").splitlines():
        if not TASK_ROW.match(line):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        status = next((cell for cell in cells if cell in STATUSES), None)
        if status:
            counts[status] += 1
    return counts


def format_row(name: str, counts: Counter[str], bold: bool = False) -> str:
    total = sum(counts.values())
    done_pct = round(100 * counts["✅"] / total) if total else 0
    values = [str(total), *(str(counts[s]) for s in STATUSES), f"{done_pct}%"]
    if bold:
        name = f"**{name}**"
        values = [f"**{v}**" for v in values]
    return f"| {name} | " + " | ".join(values) + " |"


def build_table() -> str:
    header = "| Проект | Всего | " + " | ".join(STATUSES) + " | Готово |"
    align = "| --- |" + " ---: |" * (len(STATUSES) + 2)
    rows = [header, align]
    overall: Counter[str] = Counter()
    for file_name, title in PROJECTS:
        counts = count_statuses(TASKS_DIR / file_name)
        overall.update(counts)
        rows.append(format_row(title, counts))
    rows.append(format_row("Итого", overall, bold=True))
    return "\n".join(rows)


def main() -> None:
    text = README.read_text(encoding="utf-8")
    start = text.index(START_MARK) + len(START_MARK)
    end = text.index(END_MARK)
    README.write_text(f"{text[:start]}\n{build_table()}\n{text[end:]}", encoding="utf-8")
    print(build_table())


if __name__ == "__main__":
    main()
