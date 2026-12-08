import { createApiClient } from "@pm/api-client";
import { describe, expect, it, vi } from "vitest";
import { chunk } from "../lib/chunk";
import type { AdminApi } from "./admin-api";
import { createMockAdminApi, MOCK_ACCOUNTS } from "./mock";
import { createRealAdminApi } from "./real/real-admin-api";

const ORIGIN = "http://localhost";
const SUPER = "r.saidov";
const OK = 200;

async function signedIn(): Promise<AdminApi> {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  const account = MOCK_ACCOUNTS.find((item) => item.login === SUPER);
  await api.login({ login: SUPER, password: account?.password ?? "", remember: false });
  return api;
}

function realApi(respond: (request: Request) => unknown) {
  const requests: Request[] = [];
  const fetchImpl = vi.fn((input: Request | URL | string) => {
    const request = input instanceof Request ? input : new Request(input);
    requests.push(request);
    return Promise.resolve(
      new Response(JSON.stringify(respond(request)), {
        status: OK,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
  const client = createApiClient({ baseUrl: ORIGIN, auth: "cookie", fetch: fetchImpl });
  return { api: createRealAdminApi({ session: client, api: client }), requests };
}

describe("реальный адаптер: справочники для экранов настроек", () => {
  it("ответственные за корзину и следующие волны списком — одним запросом", async () => {
    const { api, requests } = realApi(() => ({ items: [] }));
    await api.listBasketOwnerCandidates();
    await api.listNextWaves(["a", "b"]);
    expect(requests[0]?.url).toBe(`${ORIGIN}/api/v1/admin/baskets/owner-candidates`);
    expect(new URL(requests[1]?.url ?? "").pathname).toBe("/api/v1/admin/waves/next");
    expect(new URL(requests[1]?.url ?? "").searchParams.get("basket_ids")).toBe("a,b");
  });

  it("позиции без цены магазина и списки по ids", async () => {
    const { api, requests } = realApi(() => ({ items: [], meta: {} }));
    await api.listOurStorePriceGaps("store-1", { page: 1, page_size: 50 });
    await api.listSkus({ ids: "x,y", page_size: 100, archive: "all" });
    expect(new URL(requests[0]?.url ?? "").pathname).toBe(
      "/api/v1/admin/our-stores/store-1/prices/missing",
    );
    expect(new URL(requests[1]?.url ?? "").searchParams.get("ids")).toBe("x,y");
  });
});

describe("мок: справочники для экранов настроек", () => {
  it("ответственные — действующие сотрудники офиса с ролью", async () => {
    const api = await signedIn();
    const owners = await api.listBasketOwnerCandidates();
    expect(owners.length).toBeGreaterThan(0);
    expect(owners.every((owner) => owner.role !== "operator")).toBe(true);
  });

  it("следующие волны корзин списка приходят одним ответом и сужаются по basket_ids", async () => {
    const api = await signedIn();
    const baskets = await api.listBaskets({ page: 1, page_size: 20 });
    const all = await api.listNextWaves(baskets.items.map((basket) => basket.id));
    expect(all).toHaveLength(baskets.items.length);
    const first = baskets.items[0];
    const one = await api.listNextWaves(first ? [first.id] : []);
    expect(one.map((item) => item.basket_id)).toEqual(first ? [first.id] : []);
  });

  it("цену для позиции без цены можно создать: позиция уходит из «без цены»", async () => {
    const api = await signedIn();
    const [store] = (await api.listOurStores({ page: 1, page_size: 20 })).items;
    const id = store?.id ?? "";
    const before = await api.listOurStorePriceGaps(id, { page: 1, page_size: 50 });
    const gap = before.items[0];
    expect(gap).toBeDefined();
    await api.upsertOurStorePrices(id, [
      { basket_item_id: gap?.basket_item_id ?? "", price: 9_900 },
    ]);
    const after = await api.listOurStorePriceGaps(id, { page: 1, page_size: 50 });
    expect(after.meta.total).toBe(before.meta.total - 1);
    const priced = await api.listOurStorePrices(id, { page: 1, page_size: 50 });
    expect(priced.items.some((row) => row.basket_item_id === gap?.basket_item_id)).toBe(true);
  });

  it("SKU: фильтр «В корзинах», число корзин и выбор по ids", async () => {
    const api = await signedIn();
    const inBaskets = await api.listSkus({ page: 1, page_size: 100, in_baskets: "true" });
    expect(inBaskets.items.length).toBeGreaterThan(0);
    expect(inBaskets.items.every((sku) => sku.baskets_count > 0)).toBe(true);
    const outside = await api.listSkus({ page: 1, page_size: 100, in_baskets: "false" });
    expect(outside.items.every((sku) => sku.baskets_count === 0)).toBe(true);
    const picked = inBaskets.items.slice(0, 2).map((sku) => sku.id);
    const byIds = await api.listSkus({ ids: picked.join(","), page_size: 100 });
    expect(byIds.items.map((sku) => sku.id).sort()).toEqual([...picked].sort());
  });

  it("маркет показывает у каждой корзины текущую волну и статус маркета в ней", async () => {
    const api = await signedIn();
    const [store] = (await api.listStores({ page: 1, page_size: 20 })).items;
    const detail = await api.getStore(store?.id ?? "");
    expect(detail.baskets[0]?.current_wave).toMatchObject({ status: "active" });
    expect(detail.city_name_uz).not.toBe("");
    expect(detail.region_name_en).not.toBe("");
  });

  it("загрузка цен региона возвращает распознанные и пропущенные колонки", async () => {
    const api = await signedIn();
    const basket = (await api.listBaskets({ page: 1, page_size: 20 })).items.find(
      (item) => item.active_version,
    );
    const version = basket?.active_version;
    const [store] = (await api.listOurStores({ page: 1, page_size: 20 })).items;
    if (!basket || !version || !store) throw new Error("В моке нет корзины с активной версией");
    const file = new File(["x"], "prices.xlsx");
    const result = await api.importRegionPrices(basket.id, version.id, file, store.id);
    expect(result.columns.mapped.map((column) => column.key)).toContain("sap_code");
    expect(result.columns.ignored.length).toBeGreaterThan(0);
  });
});

describe("chunk", () => {
  it("режет список на пачки не длиннее size", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 100)).toEqual([]);
  });
});
