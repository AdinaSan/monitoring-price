"""Раскладки колонок листов (лист -> колонка -> поле)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Comp:
    """Блок одного конкурента: колонки цены, комментария, оборота и PI."""

    id: str
    price: str
    comment: str
    turnover: str
    pi: str
    kind: str = "chain"  # chain | bazaar
    regular: str | None = None  # «Цена без акции»
    deviation: str | None = None  # «цена конкурента / наша - 1»
    our_price: str | None = None  # если у блока своя наша цена (базары First Price)
    our_turnover: str | None = None


@dataclass(frozen=True)
class Layout:
    sheet: str
    first_row: int
    sap: str
    name: str
    km: str
    qty: str
    purchase: str
    our_price: str
    our_turnover: str
    comps: tuple[Comp, ...]
    group: str | None = None
    regular: str | None = None
    promo_until: str | None = None
    period_header: str | None = None  # колонка (строка 1) с периодом объёма продаж
    pi_row: int = 2  # строка с итоговыми формулами PI по конкурентам


def _kvi_blocks(start: str, ids: list[str]) -> tuple[Comp, ...]:
    """Лист «KVI »: цена, цена без акции, комментарий, оборот, PI — по 5 колонок."""
    from openpyxl.utils import get_column_letter as L, column_index_from_string as C

    out = []
    base = C(start)
    for i, cid in enumerate(ids):
        c = base + i * 5
        out.append(Comp(cid, L(c), L(c + 2), L(c + 3), L(c + 4), regular=L(c + 1)))
    return tuple(out)


def _median_blocks(start: str, ids: list[str]) -> tuple[Comp, ...]:
    """Лист «KVI Медиана»: цена, оборот, цена без акции, комментарий, PI."""
    from openpyxl.utils import get_column_letter as L, column_index_from_string as C

    out = []
    base = C(start)
    for i, cid in enumerate(ids):
        c = base + i * 5
        out.append(Comp(cid, L(c), L(c + 3), L(c + 1), L(c + 4), regular=L(c + 2)))
    return tuple(out)


KVI_IDS = ["makro", "havas", "baraka", "olma", "galmart", "m_cosmetic", "assorti"]

KVI_MAIN = Layout(
    sheet="KVI ",
    first_row=3,
    km="A", sap="B", name="C", purchase="D", qty="E",
    our_price="F", regular="G", promo_until="H", our_turnover="I",
    comps=_kvi_blocks("J", KVI_IDS),
    period_header="E",
)

KVI_ARCHIVE = Layout(
    sheet="KVI Медиана",
    first_row=3,
    group="A", km="B", sap="C", name="D", purchase="E", qty="F",
    our_price="G", regular="H", promo_until="I", our_turnover="J",
    comps=_median_blocks("K", KVI_IDS),
    period_header="F",
)

# First Price: цена, комментарий, оборот, PI, отклонение — по 5 колонок, начиная с R.
FP_IDS = ["havas", "makro", "baraka", "olma", "galmart", "bi1", "assorti",
          "farkhad", "universam", "chorsu"]
FP_STARTS = ["R", "W", "AB", "AG", "AL", "AQ", "AV", "BA", "BF", "BK"]
# базар -> (колонка нашей цены магазина, колонка нашего оборота)
FP_BAZAAR_OUR = {"farkhad": ("G", "K"), "universam": ("H", "L"), "chorsu": ("I", "M")}


def _fp_comps() -> tuple[Comp, ...]:
    from openpyxl.utils import get_column_letter as L, column_index_from_string as C

    out = []
    for cid, start in zip(FP_IDS, FP_STARTS):
        c = C(start)
        bazaar = cid in FP_BAZAAR_OUR
        our_price, our_turn = FP_BAZAAR_OUR.get(cid, (None, None))
        out.append(Comp(cid, L(c), L(c + 1), L(c + 2), L(c + 3),
                        kind="bazaar" if bazaar else "chain", deviation=L(c + 4),
                        our_price=our_price, our_turnover=our_turn))
    return tuple(out)


FIRST_PRICE = Layout(
    sheet="First Price Ташкент",
    first_row=3,
    km="A", sap="B", name="C", purchase="D", qty="E",
    our_price="F", our_turnover="J",
    comps=_fp_comps(),
    period_header="E",
)

# Вспомогательные подписи конкурентов (латиницей) в First Price: BQ5..BZ5.
FP_EN_LABEL_ROW = 5
FP_EN_LABEL_START = "BQ"
FP_RECOMMENDED_COLS = {"N": "all", "O": "farkhad", "P": "chorsu", "Q": "universam"}
FP_STORE_HEADER_COLS = {"farkhad": "K", "universam": "L", "chorsu": "M"}
FP_STORE_PRICE_COLS = {"K097": "G", "K083": "H", "K102": "I"}


def _reference_blocks(start: str, ids: list[str]) -> tuple[Comp, ...]:
    """Эталон upd: цена, цена без акции, комментарий, ссылка на фото, оборот, PI — по 6 колонок."""
    from openpyxl.utils import get_column_letter as L, column_index_from_string as C

    out = []
    base = C(start)
    for i, cid in enumerate(ids):
        c = base + i * 6
        out.append(Comp(cid, L(c), L(c + 2), L(c + 4), L(c + 5), regular=L(c + 1)))
    return tuple(out)


# «Эталон файла мониторинга upd.xlsx» (07.12.2026): шаблон выгрузки, заполненный для тестов.
# Строки 1–2 — шапка, строка 3 — итоговые PI, данные с 4-й; E — категория названием, F — «Спецификация».
REFERENCE_UPD = Layout(
    sheet="Лист1",
    first_row=4,
    km="A", sap="B", name="C",
    our_price="G", regular="H", promo_until="I", qty="J", purchase="K", our_turnover="L",
    comps=_reference_blocks("M", ["havas", "baraka"]),
    period_header="J",
    pi_row=3,
)
