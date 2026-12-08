import { isApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import { createMockAdminApi } from "./index";
import { MOCK_PASSWORD } from "./seed";
import { monitoringSku } from "./widgets-refs";

async function signedIn(login = "r.saidov"): Promise<AdminApi> {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  await api.login({ login, password: MOCK_PASSWORD, remember: false });
  return api;
}

const SKU = monitoringSku(0)?.id ?? "";

describe("Мок виджетов (AD-7.02)", () => {
  it("каталог: 12 типов, ключи i18n по типу, размер по умолчанию из допустимых", async () => {
    const api = await signedIn();
    const { items } = await api.getWidgetCatalog();
    expect(items).toHaveLength(12);
    for (const item of items) {
      expect(item.title_key).toBe(`widgets.${item.type}.title`);
      expect(item.sizes).toContain(item.default_size);
    }
  });

  it("каждый тип отдаёт данные со своим дискриминатором", async () => {
    const api = await signedIn();
    const { items } = await api.getWidgetCatalog();
    for (const item of items) {
      const needsSku = item.filters.some((filter) => filter.required);
      const data = await api.getWidgetData(item.type, needsSku ? { sku_id: SKU } : {});
      expect(data.type).toBe(item.type);
    }
  });

  it("промо конкурентов: сетка по неделям, эпизоды и частота; история промо — те же эпизоды", async () => {
    const api = await signedIn();
    const data = await api.getWidgetData("competitor_promos", { sku_id: SKU, weeks: 8 });
    if (data.type !== "competitor_promos") throw new Error("wrong type");
    expect(data.weeks).toHaveLength(8);
    expect(data.grid.every((row) => row.cells.length === 8)).toBe(true);
    expect(data.episodes_total).toBeGreaterThan(0);
    const history = await api.getPromoHistory({ sku_id: SKU, weeks: 8, page_size: 2 });
    expect(history.meta.total).toBe(data.episodes_total);
    expect(history.items).toHaveLength(2);
  });

  it("раскладка: по умолчанию для роли, сохранение, проверка и сброс", async () => {
    const api = await signedIn();
    const initial = await api.getDashboardLayout();
    expect(initial.is_default).toBe(true);
    expect(initial.widgets.length).toBeGreaterThan(0);

    const saved = await api.saveDashboardLayout({
      widgets: [{ id: "w1", type: "sku_price_history", size: "full", filters: { sku_id: SKU } }],
    });
    expect(saved).toMatchObject({ is_default: false, widgets: [{ id: "w1" }] });

    const invalid = api.saveDashboardLayout({
      widgets: [{ id: "w1", type: "sku_price_history", size: "narrow", filters: {} }],
    });
    await expect(invalid).rejects.toSatisfy(
      (error) => isApiError(error) && error.code === "VALIDATION_FAILED",
    );

    const reset = await api.resetDashboardLayout();
    expect(reset.is_default).toBe(true);
  });

  it("неизвестный SKU — 404", async () => {
    const api = await signedIn();
    await expect(
      api.getWidgetData("sku_price_history", { sku_id: "00000000-0000-0000-0000-000000000000" }),
    ).rejects.toSatisfy((error) => isApiError(error) && error.status === 404);
  });
});
