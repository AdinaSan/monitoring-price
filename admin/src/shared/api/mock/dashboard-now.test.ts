import { describe, expect, it } from "vitest";
import { createMockAdminApi } from ".";
import { MOCK_PASSWORD, MOCK_REGIONS } from "./seed";

async function signedIn(login: string) {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  await api.login({ login, password: MOCK_PASSWORD, remember: false });
  return api;
}

describe("мок: «Что нужно сделать сегодня»", () => {
  it("числа сходятся со сборами и со списком «Требуют внимания»", async () => {
    const api = await signedIn("r.saidov");
    const now = await api.getDashboardNow({});
    const sum = (key: "collected" | "not_started" | "in_progress" | "rework") =>
      now.collections.reduce((total, item) => total + item.tasks[key], 0);
    expect(now.to_review.tasks + now.to_approve.tasks).toBe(sum("collected"));
    expect(now.collecting.tasks).toBe(sum("not_started") + sum("in_progress") + sum("rework"));
    const attention = await api.getDashboardAttention({ current: "true" });
    expect(attention.wave).toBeNull();
    expect(attention.rows.total).toBe(now.attention.rows);
  });

  it("закрытый сбор остаётся, пока в нём есть неутверждённые маркеты", async () => {
    const now = await (await signedIn("r.saidov")).getDashboardNow({});
    expect(now.collections[0]).toMatchObject({ status: "closed", days_left: null });
    expect(now.collections.at(-1)).toMatchObject({ status: "active", days_left: 1 });
  });

  it("первый маркет плитки открывается в «Проверке» мока", async () => {
    const api = await signedIn("r.saidov");
    const now = await api.getDashboardNow({});
    for (const first of [now.to_review.first, now.to_approve.first, now.attention.first]) {
      const stores = await api.listReviewStores({ wave_id: first?.wave_id ?? "" });
      expect(stores.map((store) => store.task_id)).toContain(first?.task_id);
    }
  });

  it("чужой регион — 403, без сборов — пустой список", async () => {
    const manager = await signedIn("m.tursunova");
    await expect(manager.getDashboardNow({ region_id: MOCK_REGIONS[1]?.id })).rejects.toMatchObject(
      { status: 403 },
    );
    expect((await (await signedIn("b.nazarov")).getDashboardNow({})).collections).toEqual([]);
  });
});
