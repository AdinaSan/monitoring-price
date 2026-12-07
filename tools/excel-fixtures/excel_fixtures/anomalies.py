"""Накопитель аномалий: тип, количество, примеры."""

from __future__ import annotations

from typing import Any

MAX_EXAMPLES = 25

DESCRIPTIONS: dict[str, str] = {
    "text_price": "В колонке цены лежит текст, а не число",
    "price_cell_error": "В ячейке цены ошибка Excel (#N/A и т.п.)",
    "price_formula": "Цена задана формулой (пересчёт фасовки и т.п.); берём вычисленное значение",
    "pack_comment_without_price": "В комментарии цена за другую фасовку, а ячейка цены пуста или 0: пересчёт не сделан, товар не учтён в PI",
    "pack_comment_with_price": "В комментарии цена за другую фасовку; в ячейке цены стоит (возможно пересчитанное) значение",
    "not_found_comment": "Комментарий «Товар отсутствует» (цена пуста или 0 = не найден)",
    "not_found_comment_with_price": "Комментарий «отсутствует», но цена заполнена и учитывается в PI",
    "promo_comment_without_regular_price": "Промо отмечено только в комментарии, цена без акции не заполнена",
    "zero_price": "Цена 0 (= товар не найден; отличается от пустой ячейки только видом)",
    "turnover_error_with_price": "Оборот конкурента — ошибка при заполненной цене",
    "turnover_error_without_price": "Оборот конкурента — ошибка (#N/A) при нулевой/пустой цене; SUMIF их пропускает",
    "turnover_differs_from_price_x_qty": "Оборот в Excel не равен цена × объём",
    "row_pi_value_differs": "PI строки в Excel отличается от нашей цены / цена конкурента больше чем на 0,005",
    "row_pi_formula_inconsistent_within_competitor": "Внутри блока конкурента PI строк считается разными формулами",
    "row_pi_formula_differs_between_competitors": "PI строк у разных конкурентов считается по-разному (MROUND до 0,01 / без округления / другое направление)",
    "stale_range": "Диапазон формулы в шапке не совпадает с реальными строками данных",
    "hardcoded_total": "Итоговое число набрано руками и не совпадает с фактом",
    "sales_period_header_stale": "Период объёма продаж в шапке не соотносится с датой файла",
    "name_whitespace": "В названии лишние/неразрывные пробелы (нормализованы)",
    "duplicate_sap": "Повторяющийся SAP-код",
    "qty_not_number": "Объём продаж не число (считаем 0)",
    "our_price_missing": "Нет нашей цены",
    "cyrillic_store_code": "В заголовке код магазина набран кириллицей (К083 вместо K083); нормализован",
}


class Anomalies:
    def __init__(self) -> None:
        self._items: dict[str, list[dict[str, str]]] = {}

    def add(self, kind: str, location: str, detail: str) -> None:
        self._items.setdefault(kind, []).append({"cell": location, "detail": detail})

    def to_json(self) -> list[dict[str, Any]]:
        out = []
        for kind, items in sorted(self._items.items()):
            out.append({
                "type": kind,
                "description": DESCRIPTIONS.get(kind, kind),
                "count": len(items),
                "examples": items[:MAX_EXAMPLES],
            })
        return out

    def counts(self) -> dict[str, int]:
        return {k: len(v) for k, v in sorted(self._items.items())}
