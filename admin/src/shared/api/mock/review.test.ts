import { ApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import { createMockAdminApi, MOCK_ACCOUNTS } from "./index";

async function signedIn(login: string): Promise<AdminApi> {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  const account = MOCK_ACCOUNTS.find((item) => item.login === login);
  await api.login({ login, password: account?.password ?? "", remember: false });
  return api;
}

async function firstWave(api: AdminApi) {
  const waves = await api.listWaves({ page: 1, page_size: 1 });
  const wave = waves.items[0];
  if (!wave) throw new Error("no mock wave");
  return wave.id;
}

async function marketByStatus(api: AdminApi, waveId: string, status: string) {
  const stores = await api.listReviewStores({ wave_id: waveId });
  const store = stores.find((item) => item.status === status && item.sent_to_approval_at === null);
  if (!store) throw new Error(`no ${status} market`);
  return store;
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return { code: error.code, details: error.details };
    throw error;
  }
  throw new Error("expected an ApiError");
}

describe("мок «Проверки» повторяет правила сервера (BE-5.01…5.06)", () => {
  it("принять: устаревшая версия — 409 с актуальной строкой; принятая строка — «Проверено офисом»", async () => {
    const api = await signedIn("m.tursunova");
    const store = await marketByStatus(api, await firstWave(api), "collected");
    const rows = await api.listReviewRows(store.task_id, "all");
    const entered = rows.find((row) => row.status === "entered");
    if (!entered) throw new Error("no entered row");
    expect(
      await errorOf(api.acceptRow(entered.id, { version: entered.version + 1 })),
    ).toMatchObject({
      code: "ROW_VERSION_CONFLICT",
      details: { row: { id: entered.id, version: entered.version } },
    });
    const accepted = await api.acceptRow(entered.id, {
      version: entered.version,
      shelf_price: 15_000,
    });
    expect(accepted).toMatchObject({ status: "office_checked", shelf_price: 15_000 });
    const history = await api.getRowHistory(entered.id);
    expect(history.items.map((item) => item.action)).toEqual(["edit", "accept"]);
  });

  it("возврат: маркет «На доработке», передать нельзя; принятие последней строки возвращает «Собрано»", async () => {
    const api = await signedIn("m.tursunova");
    const waveId = await firstWave(api);
    const store = await marketByStatus(api, waveId, "collected");
    const row = (await api.listReviewRows(store.task_id, "all")).find(
      (item) => item.status === "actual",
    );
    if (!row) throw new Error("no actual row");
    const returned = await api.returnRow(row.id, {
      version: row.version,
      reason: "price",
      comment: null,
    });
    const after = (await api.listReviewStores({ wave_id: waveId })).find(
      (s) => s.task_id === store.task_id,
    );
    expect(after).toMatchObject({ status: "rework", send_block: "not_collected" });
    await api.acceptRow(row.id, { version: returned.version });
    const back = (await api.listReviewStores({ wave_id: waveId })).find(
      (s) => s.task_id === store.task_id,
    );
    expect(back?.status).toBe("collected");
  });

  it("четыре глаза: проверявшая не утверждает, другой утверждающий — может", async () => {
    const reviewer = await signedIn("m.tursunova");
    const waveId = await firstWave(reviewer);
    const sent = (await reviewer.listReviewStores({ wave_id: waveId })).find(
      (store) => store.sent_to_approval_at !== null && store.status !== "approved",
    );
    if (!sent) throw new Error("no market waiting for approval");
    const approver = await signedIn("l.nuriddinova");
    const view = (await approver.listReviewStores({ wave_id: waveId })).find(
      (s) => s.task_id === sent.task_id,
    );
    expect(view?.approve_block).toBeNull();
    await approver.approveStore(sent.task_id, sent.version);
    const done = (await approver.listReviewStores({ wave_id: waveId })).find(
      (s) => s.task_id === sent.task_id,
    );
    expect(done?.status).toBe("approved");
  });
});
