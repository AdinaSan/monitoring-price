import { describe, expect, it } from "vitest";
import { buildCatalog } from "@/shared/api/mock/widgets-catalog";
import { i18n } from "@/shared/i18n";
import { choiceList } from "./choices";
import { FILTER_FIELDS, FILTER_ORDER } from "./filters";

const { items } = buildCatalog();
const LOCALES = ["ru", "uz", "en"] as const;

describe("«Можно выбрать» в каталоге виджетов", () => {
  it("у каждой настройки есть подпись и пояснение на всех языках", () => {
    const keys = new Set([
      ...Object.keys(FILTER_FIELDS),
      ...items.flatMap((item) => item.filters.map((filter) => filter.key)),
    ]);
    for (const lng of LOCALES) {
      for (const key of keys) {
        expect(i18n.exists(`widgets.filter.${key}`, { lng }), `${lng} ${key}`).toBe(true);
      }
    }
  });

  it("порядок настроек знает все ключи — ни одна не пропадёт из списка", () => {
    expect([...FILTER_ORDER].sort()).toEqual(Object.keys(FILTER_FIELDS).sort());
  });

  it("у каждого виджета есть «для чего», подпись и пример", () => {
    for (const lng of LOCALES) {
      for (const { type } of items) {
        for (const field of ["title", "description", "caption", "example"] as const) {
          expect(i18n.exists(`widgets.${type}.${field}`, { lng }), `${lng} ${type}`).toBe(true);
        }
      }
    }
  });

  it("перечисляет настройки словами и отмечает обязательную", () => {
    const history = items.find((item) => item.type === "sku_price_history");
    expect(history && choiceList(history, i18n.t)).toBe(
      "товар — обязательно, регион, корзина, сеть, период",
    );
  });
});
