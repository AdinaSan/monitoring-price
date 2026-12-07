import { beforeEach, describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import type { CreateMetricRequest } from "../types";
import { createMockAdminApi, MOCK_ACCOUNTS } from "./index";
import { checkFormulaText } from "./metrics-check";

const SUPER = "r.saidov";
const READ_ONLY = "d.yusupova";

async function signedIn(login: string): Promise<AdminApi> {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  const account = MOCK_ACCOUNTS.find((item) => item.login === login);
  await api.login({ login, password: account?.password ?? "", remember: false });
  return api;
}

const NEW_METRIC: CreateMetricRequest = {
  code: "my_median",
  name: { ru: "Моя медиана", uz: "Mening medianam", en: "My median" },
  formula: "MEDIAN(competitor_price, found)",
  format: "sum",
  decimals: 0,
  level: "sku",
};

describe("мок метрик: список", () => {
  let api: AdminApi;
  beforeEach(async () => {
    api = await signedIn(SUPER);
  });

  it("15 стандартных метрик в порядке ТЗ, первой — PI, без изменений", async () => {
    const list = await api.listMetrics();
    expect(list).toHaveLength(15);
    expect(list.every((item) => item.is_standard && !item.is_customized)).toBe(true);
    expect(list[0]).toMatchObject({ code: "pi", decimals: 2, format: "number", version: 1 });
    expect(list[0]?.default_formula).toBe(list[0]?.formula);
    expect(list[0]?.fields).toEqual(["our_price", "sales_qty", "found", "competitor_price"]);
  });

  it("свои метрики идут после стандартных", async () => {
    await api.createMetric(NEW_METRIC);
    const list = await api.listMetrics();
    expect(list.at(-1)).toMatchObject({
      code: "my_median",
      is_standard: false,
      default_formula: null,
      version: 1,
    });
  });

  it("менеджеру без settings.manage список недоступен (403)", async () => {
    const manager = await signedIn(READ_ONLY);
    await expect(manager.listMetrics()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("каталог: 12 полей и 13 функций с подсказками на трёх языках", async () => {
    const catalog = await api.getFormulaCatalog();
    expect(catalog.fields).toHaveLength(12);
    expect(catalog.functions).toHaveLength(13);
    const hint = catalog.fields[0]?.description;
    expect([hint?.ru, hint?.uz, hint?.en].every((text) => (text ?? "") !== "")).toBe(true);
  });
});

describe("мок метрик: создание, версии, сброс, удаление", () => {
  let api: AdminApi;
  beforeEach(async () => {
    api = await signedIn(SUPER);
  });

  it("код уникален, в том числе у стандартных и удалённых метрик (409 METRIC_CODE_TAKEN)", async () => {
    await expect(api.createMetric({ ...NEW_METRIC, code: "pi" })).rejects.toMatchObject({
      code: "METRIC_CODE_TAKEN",
      status: 409,
    });
    await api.createMetric(NEW_METRIC);
    await expect(api.createMetric(NEW_METRIC)).rejects.toMatchObject({ code: "METRIC_CODE_TAKEN" });
    await api.deleteMetric("my_median");
    await expect(api.createMetric(NEW_METRIC)).rejects.toMatchObject({ code: "METRIC_CODE_TAKEN" });
  });

  it("неверный код, пустое название и знаки вне 0–6 — 422 VALIDATION_FAILED", async () => {
    await expect(api.createMetric({ ...NEW_METRIC, code: "Bad Code" })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(
      api.createMetric({ ...NEW_METRIC, name: { ...NEW_METRIC.name, uz: " " } }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(api.createMetric({ ...NEW_METRIC, decimals: 7 })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("формула с ошибкой при создании — 422 METRIC_FORMULA_INVALID с issue, position, token", async () => {
    await expect(
      api.createMetric({ ...NEW_METRIC, formula: "SUM(price, found)" }),
    ).rejects.toMatchObject({
      code: "METRIC_FORMULA_INVALID",
      status: 422,
      details: { issue: "unknown_name", position: 4, token: "price" },
    });
  });

  it("смена формулы повышает версию, остальные поля — нет; стандартная получает is_customized", async () => {
    const same = await api.updateMetric("pi", { decimals: 3 });
    expect(same).toMatchObject({ version: 1, decimals: 3, is_customized: true });
    const changed = await api.updateMetric("pi", { formula: "SUM(our_price, found)" });
    expect(changed).toMatchObject({ version: 2, formula: "SUM(our_price, found)" });
    expect(changed.updated_at).not.toBeNull();
    const repeat = await api.updateMetric("pi", { formula: "SUM(our_price, found)" });
    expect(repeat.version).toBe(2);
  });

  it("уровень стандартной метрики не меняется (422 standard_level_fixed), у своей — меняется", async () => {
    await expect(api.updateMetric("pi", { level: "sku" })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: {
        fields: [expect.objectContaining({ path: "level", code: "standard_level_fixed" })],
      },
    });
    await api.createMetric(NEW_METRIC);
    expect((await api.updateMetric("my_median", { level: "category" })).level).toBe("category");
  });

  it("сброс возвращает значения ТЗ, повышая версию, если формула менялась", async () => {
    await api.updateMetric("pi", { formula: "SUM(our_price, found)", decimals: 4 });
    const reset = await api.resetMetric("pi");
    expect(reset).toMatchObject({
      is_customized: false,
      decimals: 2,
      version: 3,
      updated_at: null,
    });
    expect(reset.formula).toBe(reset.default_formula);
    await api.updateMetric("pi", { decimals: 5 });
    expect((await api.resetMetric("pi")).version).toBe(3);
  });

  it("сброс своей метрики и удаление стандартной — 409 CONFLICT", async () => {
    await api.createMetric(NEW_METRIC);
    await expect(api.resetMetric("my_median")).rejects.toMatchObject({
      code: "CONFLICT",
      details: { reason: "not_standard" },
    });
    await expect(api.deleteMetric("pi")).rejects.toMatchObject({
      code: "CONFLICT",
      details: { reason: "standard_metric" },
    });
  });

  it("удалённая метрика пропадает из списка, неизвестная — 404", async () => {
    await api.createMetric(NEW_METRIC);
    await api.deleteMetric("my_median");
    expect((await api.listMetrics()).some((item) => item.code === "my_median")).toBe(false);
    await expect(api.updateMetric("my_median", { decimals: 1 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("мок метрик: проверка формулы", () => {
  it("верная формула: valid, поля и пример для Excel", async () => {
    const api = await signedIn(SUPER);
    const result = await api.checkFormula("SUM(our_price * sales_qty, found) / COUNT(found)");
    expect(result.valid).toBe(true);
    expect(result.issue).toBeNull();
    expect(result.fields).toEqual(["our_price", "sales_qty", "found"]);
    expect(result.excel).toContain("IFERROR");
  });

  it.each([
    ["", "empty", 0],
    ["   ", "empty", 0],
    ["x".repeat(2001), "too_long", 2000],
    ["SUM(our_price # 2)", "unexpected_character", 14],
    ["SUM(our_price))", "unexpected_token", 14],
    ["SUM(our_price", "unexpected_end", 13],
    ["SUM(price)", "unknown_name", 4],
    ["FOO(our_price)", "unknown_function", 0],
    ["SUM(our_price, found, found)", "argument_count", 0],
    ["our_price + SUM(our_price)", "field_outside_aggregate", 0],
    ["SUM(SUM(our_price))", "nested_aggregate", 4],
    ["ROUND(2, 1)", "no_aggregate", 0],
  ])("%j → %s на позиции %i", (formula, issue, position) => {
    expect(checkFormulaText(formula).issue).toMatchObject({ issue, position });
  });

  it("слишком глубокая вложенность скобок", () => {
    const formula = `SUM(${"ABS(".repeat(20)}our_price${")".repeat(20)})`;
    expect(checkFormulaText(formula).issue?.issue).toBe("too_deep");
  });
});

describe("мок метрик: предпросмотр на волне", () => {
  it("считает по уровню метрики; значения null — «посчитать нельзя»", async () => {
    const api = await signedIn(SUPER);
    const waves = await api.listWaves({ page_size: 1 });
    const waveId = waves.items[0]?.id ?? "";
    const bySku = await api.previewMetric({
      wave_id: waveId,
      formula: "MEDIAN(competitor_price, found)",
      level: "sku",
      official: false,
    });
    expect(bySku.items.length).toBeGreaterThan(0);
    expect(bySku.items.every((item) => item.sku_id !== null && item.chain_id === null)).toBe(true);
    const wave = await api.previewMetric({
      wave_id: waveId,
      formula: "COUNT(found)",
      level: "wave",
      official: true,
    });
    expect(wave.items).toHaveLength(1);
    expect(wave.items[0]).toMatchObject({ chain_id: null, region_id: null, sku_id: null });
  });

  it("неизвестная волна — 404, формула с ошибкой — 422", async () => {
    const api = await signedIn(SUPER);
    const waveId = (await api.listWaves({ page_size: 1 })).items[0]?.id ?? "";
    await expect(
      api.previewMetric({
        wave_id: "0194a1b2-0000-7000-8000-000000000000",
        formula: "COUNT()",
        level: "wave",
        official: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      api.previewMetric({ wave_id: waveId, formula: "SUM(", level: "wave", official: false }),
    ).rejects.toMatchObject({ code: "METRIC_FORMULA_INVALID" });
  });
});
