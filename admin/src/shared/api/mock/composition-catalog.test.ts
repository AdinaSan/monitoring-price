import { beforeEach, describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import { mostCommonPrice } from "./composition-catalog";
import { createMockAdminApi, MOCK_PASSWORD } from "./index";

let api: AdminApi;

beforeEach(async () => {
  api = createMockAdminApi({ delayMs: 0, storage: null });
  await api.login({ login: "r.saidov", password: MOCK_PASSWORD, remember: false });
});

const preview = (set: "kvi" | "first_price") =>
  api.previewComposition({ composition: "set", set_code: set });

describe("Состав корзины в моке — по данным каталога и «Цен и продаж»", () => {
  it("счётчики набора совпадают со сводкой наборов", async () => {
    const kvi = (await api.getSkuSets()).items.find((item) => item.set === "kvi");
    expect(await preview("kvi")).toEqual({
      skus: kvi?.skus_count,
      without_price: kvi?.without_price_count,
      without_sales: kvi?.without_sales_count,
    });
    expect(await preview("kvi")).toEqual({ skus: 30, without_price: 3, without_sales: 2 });
  });

  it("новый SKU, смена набора и указанная цена видны сразу", async () => {
    const before = await preview("first_price");
    const sku = await api.createSku({
      name: "Новинка",
      category_id: null,
      brand: null,
      pack_qty: null,
      pack_unit: null,
      spec: null,
      ean: null,
      km_number: null,
      sets: ["first_price"],
    });
    expect(await preview("first_price")).toEqual({
      skus: before.skus + 1,
      without_price: before.without_price + 1,
      without_sales: before.without_sales + 1,
    });
    const store = (await api.listOurStores({})).items[0];
    await api.saveSkuStorePrice(store?.id ?? "", sku.id, {
      price: 5_000,
      regular_price: null,
      promo_until: null,
    });
    expect((await preview("first_price")).without_price).toBe(before.without_price);
    await api.updateSku(sku.id, { sets: [] });
    expect((await preview("first_price")).skus).toBe(before.skus);
  });

  it("цена — как в большинстве магазинов; при равенстве меньшая; без цен — null", () => {
    expect(mostCommonPrice([900, 1_000, 1_000])).toBe(1_000);
    expect(mostCommonPrice([1_000, 900])).toBe(900);
    expect(mostCommonPrice([])).toBeNull();
  });
});
