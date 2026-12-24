import { ApiError, type ErrorCode } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import type { CompositionCounts } from "@/shared/api";
import { i18n } from "@/shared/i18n";
import { DIRECTORY } from "@/test/basket-wizard";
import { planOf } from "./plan";
import { setupRequest } from "./request";
import { stepOfError } from "./server-errors";
import { wizardSummary } from "./summary";
import { wizardProblems } from "./validate";
import { EMPTY_WIZARD, withKind, withSet, type WizardState } from "./wizard-state";

const { t } = i18n;
const COUNTS: CompositionCounts = { skus: 248, without_price: 0, without_sales: 0 };
const FULL: WizardState = {
  ...withSet(EMPTY_WIZARD, "kvi", t),
  placeKeys: ["makro:r-tk", "makro:r-sa", "havas-2", "chorsu-1"],
  regionStores: { "r-tk": "our-K097", "r-sa": "our-K201" },
  operatorIds: ["op-Рано"],
  dates: { start: "2026-12-28", end: "2026-12-30", repeat: "week" },
};
const problemsOf = (state: WizardState, counts: CompositionCounts | undefined = COUNTS) =>
  wizardProblems(state, { plan: planOf(state, DIRECTORY), counts, t, locale: "ru" });
const summaryOf = (state: WizardState) =>
  wizardSummary(state, { plan: planOf(state, DIRECTORY), counts: COUNTS, t, locale: "ru" });
const requestOf = (state: WizardState, active = true) =>
  setupRequest(state, planOf(state, DIRECTORY), active, t);

describe("Состояние мастера", () => {
  it("набор заполняет пустое название и меняет подставленное, но не введённое", () => {
    expect(withSet(EMPTY_WIZARD, "kvi", t).name).toBe("KVI");
    expect(withSet(FULL, "first_price", t).name).toBe("First Price");
    expect(withSet(FULL, "own", t).name).toBe("");
    expect(withSet({ ...FULL, name: "Моя" }, "top", t).name).toBe("Моя");
  });

  it("смена типа сбрасывает товары и повтор; у разовой повтора нет", () => {
    const once = withKind(FULL, "once", t);
    expect(once).toMatchObject({ goods: { set: null, skus: [] }, name: "" });
    expect(once.dates.repeat).toBe("once");
    expect(withKind(once, "regular", t).dates.repeat).toBe("week");
  });
});

describe("Проверка шагов", () => {
  it("заполненный мастер — без ошибок, пустой — ошибка на каждом шаге", () => {
    expect(problemsOf(FULL)).toEqual({ what: [], where: [], who: [], when: [] });
    expect(problemsOf(EMPTY_WIZARD)).toEqual({
      what: [t("basket_wizard.err_set"), t("basket_wizard.err_name")],
      where: [t("basket_wizard.err_where")],
      who: [t("basket_wizard.err_who")],
      when: [t("basket_wizard.err_dates")],
    });
  });

  it("свой список без SKU и пустой набор справочника", () => {
    expect(problemsOf({ ...FULL, goods: { set: "own", skus: [] } }).what).toEqual([
      t("basket_wizard.err_skus"),
    ]);
    expect(problemsOf(FULL, { ...COUNTS, skus: 0 }).what).toEqual([
      t("basket_wizard.set_empty", { set: "KVI" }),
    ]);
  });

  it("регион без нашего магазина и регион без оператора названы", () => {
    const state = { ...FULL, regionStores: { "r-tk": "our-K097" }, operatorIds: ["op-Азиз"] };
    const { where, who } = problemsOf(state);
    expect(where).toEqual([t("basket_wizard.err_anchor", { region: "Самарканд" })]);
    expect(who).toEqual([
      t("basket_wizard.err_who_region", { region: "Самарканд" }),
      t("basket_wizard.err_who_region", { region: "Фергана" }),
    ]);
  });

  it("даты: окончание раньше начала и длиннее повтора", () => {
    const { dates } = FULL;
    expect(problemsOf({ ...FULL, dates: { ...dates, end: "2026-12-27" } }).when).toEqual([
      t("baskets.err_end_before"),
    ]);
    expect(problemsOf({ ...FULL, dates: { ...dates, end: "2027-01-10" } }).when).toHaveLength(1);
  });
});

describe("Запрос создания", () => {
  it("набор: регионы сети — places, отдельные маркеты и базары — store_ids", () => {
    expect(requestOf(FULL)).toEqual({
      name: "KVI",
      kind: "regular",
      composition: { composition: "set", set_code: "kvi" },
      places: [{ chain_id: "makro", region_ids: ["r-tk", "r-sa"] }],
      store_ids: ["havas-2", "chorsu-1"],
      region_stores: [
        { region_id: "r-tk", our_store_id: "our-K097" },
        { region_id: "r-sa", our_store_id: "our-K201" },
      ],
      operator_ids: ["op-Рано"],
      schedule: {
        frequency: "week",
        start_date: "2026-12-28",
        end_date: "2026-12-30",
        is_active: true,
      },
    });
  });

  it("разовая со своим списком: один сбор, порядок SKU сохранён", () => {
    const once = withKind(FULL, "once", t);
    const request = requestOf({
      ...once,
      name: " Сыры ",
      goods: {
        set: null,
        skus: [
          { id: "s2", categoryId: null },
          { id: "s1", categoryId: "c1" },
        ],
      },
    });
    expect(request).toMatchObject({
      name: "Сыры",
      kind: "once",
      composition: { composition: "list", sku_ids: ["s2", "s1"] },
      schedule: { frequency: "once" },
    });
  });

  it("«Запускаю вручную» — повтор once у регулярной корзины", () => {
    const manual = { ...FULL, dates: { ...FULL.dates, repeat: "once" } } satisfies WizardState;
    expect(requestOf(manual)).toMatchObject({ kind: "regular", schedule: { frequency: "once" } });
  });

  it("черновик: без товаров — состав из файла, без дат — без сроков, с датами — выключен", () => {
    const empty = requestOf({ ...EMPTY_WIZARD, name: "Черновик" }, false);
    expect(empty).toMatchObject({ composition: { composition: "file" }, places: [] });
    expect(empty).not.toHaveProperty("schedule");
    expect(requestOf(FULL, false).schedule?.is_active).toBe(false);
  });
});

describe("Итог", () => {
  it("каждый шаг одной строкой", () => {
    const summary = summaryOf(FULL);
    expect(summary.what).toBe("Набор KVI · 248 SKU");
    expect(summary.where).toBe("4 маркета · makro, havas, chorsu");
    expect(summary.who).toBe("Рано");
    expect(summary.when).toBe("28–30 дек, каждую неделю");
  });

  it("незаполненные шаги — без сводки; разовая — «один раз»", () => {
    expect(summaryOf(EMPTY_WIZARD)).toEqual({ what: null, where: null, who: null, when: null });
    expect(summaryOf(withKind(FULL, "once", t)).when).toBe("28–30 дек, один раз");
  });
});

describe("Ошибка сервера → шаг", () => {
  const failure = (code: ErrorCode, details: Record<string, unknown> | null) =>
    new ApiError({
      status: 422,
      requestId: null,
      body: { code, message_ru: "—", message_uz: "—", message_en: "—", details },
    });

  it.each([
    [failure("NOT_FOUND", { field: "sku_ids" }), "what"],
    [failure("STORE_PAIR_REGION_MISMATCH", { our_store_id: "1" }), "where"],
    [failure("NOT_FOUND", { field: "operator_ids" }), "who"],
    [
      failure("VALIDATION_FAILED", {
        fields: [{ path: "schedule.end_date", code: "custom", message: "x" }],
      }),
      "when",
    ],
    [failure("FORBIDDEN", null), null],
    [new Error("сеть"), null],
  ])("случай %#", (error, step) => {
    expect(stepOfError(error)).toBe(step);
  });
});
