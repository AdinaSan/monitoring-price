"""PI по формуле ТЗ (раздел 6): Σ(наша цена × объём) / Σ(цена конкурента × объём).

Считается по SKU, найденным у конкурента.
"""

from reconcile.model import PiResult, WaveSheet


def compute_pi(sheet: WaveSheet, competitor: str) -> PiResult:
    numerator = 0.0
    denominator = 0.0
    found = 0
    for row in sheet.rows.values():
        price = row.competitor_prices.get(competitor)
        if price is None:
            continue
        found += 1
        if row.our_price is None or row.volume is None:
            continue
        numerator += row.our_price * row.volume
        denominator += price * row.volume
    pi = numerator / denominator if denominator > 0 else None
    return PiResult(pi=pi, found=found, total=len(sheet.rows))
