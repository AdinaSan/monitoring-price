import { describe, expect, it } from "vitest";
import { createMockAdminApi } from ".";
import { MOCK_PASSWORD, MOCK_REGIONS } from "./seed";

function mockApi() {
  return createMockAdminApi({ delayMs: 0, storage: null });
}

async function signedIn(login: string) {
  const api = mockApi();
  await api.login({ login, password: MOCK_PASSWORD, remember: false });
  return api;
}

describe("мок: дашборд, фото, профиль оператора", () => {
  it("дашборд: последняя неделя с двумя корзинами, счётчики сходятся", async () => {
    const api = await signedIn("r.saidov");
    const summary = await api.getDashboard({});
    expect(summary.wave?.number).toBe(49);
    expect(summary.wave?.waves.map((wave) => wave.basket.code).sort()).toEqual(["KVI", "SKVI"]);
    const { tasks, rows } = summary;
    expect(tasks.total).toBe(11);
    expect(
      tasks.not_started +
        tasks.in_progress +
        tasks.collected +
        tasks.rework +
        tasks.approved +
        tasks.not_collected,
    ).toBe(tasks.total);
    expect(rows.marked + rows.not_marked).toBe(rows.total);
    expect(summary.collection.days).toHaveLength(8);
    expect(summary.collection.days.filter((day) => day.is_today)).toHaveLength(1);
    expect(summary.collection.days.at(-1)?.is_future).toBe(true);
    expect(summary.collection.checked_total).toBe(rows.marked);
  });

  it("менеджер Ферганы не видит волн: wave = null", async () => {
    const api = await signedIn("b.nazarov");
    const summary = await api.getDashboard({});
    expect(summary.wave).toBeNull();
    expect((await api.getDashboardMatrix({})).items).toEqual([]);
  });

  it("чужой регион — 403, другая неделя — прошлая волна", async () => {
    const api = await signedIn("m.tursunova");
    await expect(api.getDashboard({ region_id: MOCK_REGIONS[1]?.id })).rejects.toMatchObject({
      status: 403,
    });
    const previous = await api.getDashboard({ iso_year: 2026, number: 48 });
    expect(previous.wave?.waves).toHaveLength(1);
    await expect(api.getDashboard({ iso_year: 2026, number: 1 })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("«Требуют внимания»: строки «Внимание» и маркеты по причинам", async () => {
    const api = await signedIn("r.saidov");
    const attention = await api.getDashboardAttention({ limit: 2 });
    expect(attention.rows.total).toBeGreaterThan(0);
    expect(attention.rows.items).toHaveLength(2);
    expect(attention.markets.by_kind.not_collected).toBe(1);
    expect(attention.markets.by_kind.stuck).toBe(1);
  });

  it("«Сейчас в маркетах» и снятие блокировки: идемпотентно, нужны права на управление", async () => {
    const api = await signedIn("r.saidov");
    const live = await api.getDashboardLive({});
    expect(live.items).toHaveLength(2);
    const [first] = live.items;
    await api.unlockTask(first?.task_id ?? "");
    await api.unlockTask(first?.task_id ?? "");
    expect((await api.getDashboardLive({})).items).toHaveLength(1);

    const approver = await signedIn("l.nuriddinova");
    await expect(approver.unlockTask(first?.task_id ?? "")).rejects.toMatchObject({ status: 403 });
  });

  it("фото: лента с фильтрами и коллаж SKU с медианой и отклонением", async () => {
    const api = await signedIn("r.saidov");
    const feed = await api.listPhotos({});
    expect(feed.meta.total).toBeGreaterThan(24);
    expect(feed.items).toHaveLength(24);
    const [photo] = feed.items;
    const byStore = await api.listPhotos({ store_id: photo?.store.id });
    expect(byStore.items.every((item) => item.store.id === photo?.store.id)).toBe(true);

    const row = photo?.rows[0];
    const collage = await api.getPhotoCollage({
      sku_id: row?.sku.id ?? "",
      wave_id: photo?.wave.id ?? "",
    });
    expect(collage.stores).toBe(collage.items.length);
    expect(collage.median_price?.value).not.toBeNull();
    expect(collage.items[0]?.row.deviation_from_median_percent).not.toBeUndefined();
    await expect(
      api.getPhotoCollage({ sku_id: "no", wave_id: photo?.wave.id ?? "" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("список операторов содержит активность, профиль — маркеты, статистику и календарь", async () => {
    const api = await signedIn("r.saidov");
    const page = await api.listOperators({ page_size: 100 });
    const busy = page.items.find((item) => item.activity.current_market !== null);
    expect(busy).toBeDefined();
    const withMarkets = page.items.find((item) => item.activity.markets > 0);
    expect(withMarkets?.activity.wave).toEqual({ iso_year: 2026, number: 49 });

    const markets = await api.getOperatorMarkets(withMarkets?.id ?? "", {});
    expect(markets.items).toHaveLength(withMarkets?.activity.markets ?? -1);

    const stats = await api.getOperatorStats(withMarkets?.id ?? "", {
      from: "2026-11-01",
      to: "2026-11-30",
      group_by: "week",
    });
    expect(stats.buckets.length).toBeGreaterThanOrEqual(5);
    expect(stats.totals.visits).toBe(stats.buckets.reduce((sum, item) => sum + item.visits, 0));
    expect(stats.previous.to).toBe("2026-10-31");

    const calendar = await api.getOperatorCalendar(withMarkets?.id ?? "", "2026-11");
    expect(calendar.days.every((day) => day.date.startsWith("2026-11"))).toBe(true);
    await expect(
      api.getOperatorStats(withMarkets?.id ?? "", { from: "2026-12-01", to: "2026-11-01" }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
