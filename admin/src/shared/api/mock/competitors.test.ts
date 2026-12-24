import { beforeEach, describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import { createMockAdminApi, MOCK_PASSWORD } from "./index";

let api: AdminApi;

beforeEach(async () => {
  api = createMockAdminApi({ delayMs: 0, storage: null });
  await api.login({ login: "r.saidov", password: MOCK_PASSWORD, remember: false });
});

const cityId = async (name: string) => (await api.listCities({ q: name })).items[0]?.id ?? "";
const chain = async (name: string) => {
  const found = (await api.listCompetitors({ q: name })).items[0];
  if (!found) throw new Error(`${name} not found`);
  return found;
};
const roles = async (name: string) =>
  (await chain(name)).stores.map((store) => `${store.name}: ${store.role}`);

describe("Мок «Конкуренты» по правилам бэкенда", () => {
  it("ошибка в любом маркете — не создаётся ничего", async () => {
    const samarkand = (await api.listOurStores({ q: "K201" })).items[0];
    await expect(
      api.createCompetitor({
        name: "Baraka",
        kind: "bazaar",
        stores: [
          { city_id: await cityId("Ташкент"), name: "Первый" },
          { city_id: await cityId("Ташкент"), name: "Второй", our_store_id: samarkand?.id },
        ],
      }),
    ).rejects.toMatchObject({ code: "STORE_PAIR_REGION_MISMATCH" });
    expect((await api.listCompetitors({ q: "Baraka" })).items).toHaveLength(0);
  });

  it("«разные цены»: включили — все основные, выключили — в регионе остаётся первый", async () => {
    const { id } = await chain("Сеть А");
    await api.updateChain(id, { prices_differ: true });
    expect(await roles("Сеть А")).toContain("Сеть А · Каттакурган: primary");
    await expect(
      api.setStoreRole((await chain("Сеть А")).stores[0]?.id ?? "", { role: "reserve" }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await api.updateChain(id, { prices_differ: false });
    expect(await roles("Сеть А")).toEqual([
      "Сеть А · Чиланзар: primary",
      "Сеть А · Самарканд: primary",
      "Сеть А · Каттакурган: reserve",
      "Сеть А · Фергана: primary",
    ]);
  });

  it("признак «разные цены» у базара отклоняется", async () => {
    const { id } = await chain("Сиаб базар");
    await expect(api.updateChain(id, { prices_differ: true })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });
});
