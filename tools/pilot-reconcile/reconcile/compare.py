"""Сравнение двух листов волны: PI по конкурентам, цены по SKU, SKU только в одном файле."""

from dataclasses import dataclass

from reconcile.headers import norm
from reconcile.model import PiResult, WaveSheet
from reconcile.pi import compute_pi

KORZINKA = "Korzinka"


@dataclass(frozen=True)
class Tolerances:
    """Допуски: разница цены в сумах и разница PI, которые ещё не считаются расхождением."""

    price: float = 0.0
    pi: float = 0.0005


@dataclass(frozen=True)
class PiLine:
    competitor: str
    system: PiResult
    excel: PiResult
    excel_in_file: float | None
    matches: bool


@dataclass(frozen=True)
class PriceDiff:
    sap: str
    name: str
    competitor: str
    system: float | None
    excel: float | None


@dataclass(frozen=True)
class Missing:
    sap: str
    name: str
    only_in: str


@dataclass(frozen=True)
class Reconciliation:
    pi: list[PiLine]
    prices: list[PriceDiff]
    missing: list[Missing]
    unmatched_competitors: list[str]

    @property
    def clean(self) -> bool:
        return (
            all(line.matches for line in self.pi)
            and not self.prices
            and not self.missing
            and not self.unmatched_competitors
        )


def _differs(a: float | None, b: float | None, tolerance: float) -> bool:
    if a is None or b is None:
        return a is not b
    return abs(a - b) > tolerance


def match_competitors(
    system: WaveSheet, excel: WaveSheet, aliases: dict[str, str]
) -> tuple[dict[str, str], list[str]]:
    """Excel-конкурент → системный. `aliases`: имя в Excel → имя в системе (без регистра)."""
    by_norm = {norm(name): name for name in system.competitors}
    pairs: dict[str, str] = {}
    unmatched: list[str] = []
    for name in excel.competitors:
        target = by_norm.get(norm(aliases.get(norm(name), name)))
        if target is None:
            unmatched.append(f"{name} (Excel)")
        else:
            pairs[name] = target
    paired = set(pairs.values())
    unmatched += [f"{name} (система)" for name in system.competitors if name not in paired]
    return pairs, unmatched


def reconcile(
    system: WaveSheet, excel: WaveSheet, tolerances: Tolerances, aliases: dict[str, str]
) -> Reconciliation:
    pairs, unmatched = match_competitors(system, excel, aliases)
    pi_lines: list[PiLine] = []
    for excel_name, system_name in pairs.items():
        mine, theirs = compute_pi(system, system_name), compute_pi(excel, excel_name)
        matches = not _differs(mine.pi, theirs.pi, tolerances.pi) and mine.found == theirs.found
        pi_lines.append(PiLine(system_name, mine, theirs, excel.file_pi.get(excel_name), matches))
    prices: list[PriceDiff] = []
    missing = [
        Missing(row.sap, row.name, "система")
        for sap, row in system.rows.items()
        if sap not in excel.rows
    ] + [
        Missing(row.sap, row.name, "Excel")
        for sap, row in excel.rows.items()
        if sap not in system.rows
    ]
    for sap, mine_row in system.rows.items():
        their_row = excel.rows.get(sap)
        if their_row is None:
            continue
        if _differs(mine_row.our_price, their_row.our_price, tolerances.price):
            prices.append(
                PriceDiff(sap, mine_row.name, KORZINKA, mine_row.our_price, their_row.our_price)
            )
        for excel_name, system_name in pairs.items():
            a = mine_row.competitor_prices.get(system_name)
            b = their_row.competitor_prices.get(excel_name)
            if _differs(a, b, tolerances.price):
                prices.append(PriceDiff(sap, mine_row.name, system_name, a, b))
    return Reconciliation(pi_lines, prices, missing, unmatched)
