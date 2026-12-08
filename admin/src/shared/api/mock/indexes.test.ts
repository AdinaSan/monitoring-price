import { describe, expect, it } from "vitest";
import type { AdminApi } from "../admin-api";
import { createMockAdminApi, MOCK_ACCOUNTS } from "./index";
import { median } from "./indexes-calc";
import { isoWeekOf, isoWeekStart } from "./iso-week";
import { MOCK_REGIONS } from "./seed";

const SUPER = "r.saidov";
const APPROVER = "l.nuriddinova";
const MANAGER_SAMARKAND = "o.kadyrov";
const FERGANA_ONLY = "b.nazarov";
const KVI = "0194a1b2-0000-7000-8000-003100000001";
const SAMARKAND = MOCK_REGIONS[1]?.id ?? "";
const FERGANA = MOCK_REGIONS[2]?.id ?? "";

async function signedIn(login: string): Promise<AdminApi> {
  const api = createMockAdminApi({ delayMs: 0, storage: null });
  const account = MOCK_ACCOUNTS.find((item) => item.login === login);
  await api.login({ login, password: account?.password ?? "", remember: false });
  return api;
}

const xlsx = (name: string) => new File(["data"], name);

describe("ISO-неделя и медиана", () => {
  it("номер волны — ISO-неделя даты, на стыке лет — год недели", () => {
    expect(isoWeekOf("2026-11-30")).toEqual({ isoYear: 2026, number: 49 });
    expect(isoWeekOf("2026-12-06")).toEqual({ isoYear: 2026, number: 49 });
    expect(isoWeekOf("2027-01-01")).toEqual({ isoYear: 2026, number: 53 });
    expect(isoWeekStart(2026, 49)).toBe("2026-11-30");
  });

  it("медиана: при чётном числе — среднее двух средних (пример ТЗ)", () => {
    expect(median([13_900, 14_500, 14_900, 15_900])).toBe(14_700);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([])).toBeNull();
  });
});

describe("мок индексов", () => {
  it("последняя неделя: PI по корзинам, покрытие без порога, черновик не меньше официального", async () => {
    const api = await signedIn(SUPER);
    const official = await api.getBasketIndexes({});
    expect(official).toMatchObject({ iso_year: 2026, number: 49, official: true });
    expect(new Set(official.waves.map((wave) => wave.source))).toEqual(
      new Set(["collected", "imported"]),
    );
    const draft = await api.getBasketIndexes({ official: "false" });
    const found = (data: typeof official) => data.items.reduce((sum, item) => sum + item.found, 0);
    expect(found(draft)).toBeGreaterThan(found(official));
    for (const item of draft.items) {
      expect(item.found).toBeLessThanOrEqual(item.total);
      if (item.pi !== null) expect(item.pi).toBeGreaterThan(0.5);
    }
  });

  it("«только точные совпадения» убирает аналоги", async () => {
    const api = await signedIn(SUPER);
    const exact = await api.getBasketIndexes({ official: "false", exact_only: "true" });
    expect(exact.items.every((item) => item.analog === 0)).toBe(true);
  });

  it("сумма вкладов SKU сети равна PI − 1", async () => {
    const api = await signedIn(SUPER);
    const { waves } = await api.getBasketIndexes({ official: "false" });
    const wave = waves.find((item) => item.basket_id === KVI);
    const chainId = "0194a1b2-0000-7000-8000-002200000001";
    const result = await api.getIndexContributions({
      wave_id: wave?.id ?? "",
      chain_id: chainId,
      official: "false",
      limit: 200,
    });
    const sum = result.items.reduce((total, item) => total + item.contribution, 0);
    expect(sum).toBeCloseTo((result.chains[0]?.pi ?? 0) - 1, 6);
    expect(result.items[0]?.sales_volume).toBeDefined();
  });

  it("тренд KVI: прошлые волны из Excel и собранные по возрастанию недель", async () => {
    const api = await signedIn(SUPER);
    const trend = await api.getIndexTrend({ basket_id: KVI, limit: 12 });
    const numbers = trend.points.map((point) => point.number);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(trend.points[0]?.source).toBe("imported");
    expect(trend.points.at(-1)?.source).toBe("collected");
  });

  it("медиана рынка: от 3 конкурентов, мин ≤ медиана ≤ макс, PI к медиане по регионам и всего", async () => {
    const api = await signedIn(SUPER);
    const { waves } = await api.getBasketIndexes({});
    const median = await api.getMarketMedian({
      wave_id: waves[0]?.id ?? "",
      only_with_median: "true",
      page_size: 100,
    });
    for (const item of median.items) {
      expect(item.competitors_found).toBeGreaterThanOrEqual(3);
      expect(item.min_price ?? 0).toBeLessThanOrEqual(item.median ?? 0);
      expect(item.median ?? 0).toBeLessThanOrEqual(item.max_price ?? 0);
    }
    expect(median.pi_to_median.at(-1)?.region_id).toBeNull();
  });

  it("отчёт по категориям: дешевле + дороже + равно = найдено", async () => {
    const api = await signedIn(SUPER);
    const { waves } = await api.getBasketIndexes({});
    const report = await api.getCategoryReport({ wave_id: waves[0]?.id ?? "", by: "km" });
    expect(report.items.length).toBeGreaterThan(0);
    for (const item of report.items) {
      expect(item.cheaper + item.pricier + item.equal).toBe(item.found);
    }
  });

  it("регион вне зоны — 403, менеджер без волн в регионе видит пустую неделю", async () => {
    const samarkand = await signedIn(MANAGER_SAMARKAND);
    await expect(
      samarkand.getBasketIndexes({ region_id: MOCK_REGIONS[0]?.id }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const own = await samarkand.getBasketIndexes({ region_id: SAMARKAND });
    expect(own.items.length).toBeGreaterThan(0);
    const fergana = await signedIn(FERGANA_ONLY);
    const empty = await fergana.getBasketIndexes({ region_id: FERGANA });
    expect(empty).toMatchObject({ iso_year: null, number: null, items: [] });
  });

  it("пересчёт — только с правом review.approve", async () => {
    const approver = await signedIn(APPROVER);
    const { waves } = await approver.getBasketIndexes({});
    const collected = waves.find((wave) => wave.source === "collected");
    const result = await approver.recalculatePi(collected?.id ?? "");
    expect(result.snapshots).toBeGreaterThan(0);
    const manager = await signedIn(MANAGER_SAMARKAND);
    await expect(manager.recalculatePi(collected?.id ?? "")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("мок прошлых волн из Excel", () => {
  it("загрузка → отчёт → применение: волна появляется в списке и в индексах, удаление убирает её", async () => {
    const api = await signedIn(SUPER);
    const session = await api.uploadHistoryImport({
      file: xlsx("KVI 26.10.2026.xlsx"),
      basket_id: KVI,
      region_id: SAMARKAND,
      wave_date: "2026-10-26",
    });
    expect(session).toMatchObject({ kind: "history_wave", number: 44, can_apply: true });
    expect(session.unknown_competitors).toHaveLength(1);
    const applied = await api.applyHistoryImport(session.id);
    const waveId = applied.result?.history_wave_id ?? "";
    const list = await api.listHistoryWaves({ region_id: SAMARKAND });
    expect(list.items.map((item) => item.id)).toContain(waveId);
    const week = await api.getBasketIndexes({ iso_year: 2026, number: 44, region_id: SAMARKAND });
    expect(week.waves.map((wave) => wave.id)).toContain(waveId);
    await api.deleteHistoryWave(waveId);
    const after = await api.listHistoryWaves({ region_id: SAMARKAND });
    expect(after.items).toHaveLength(0);
  });

  it("неделя уже занята — 409, файл с ошибками не применяется", async () => {
    const api = await signedIn(SUPER);
    const upload = (date: string, name = "KVI.xlsx") =>
      api.uploadHistoryImport({
        file: xlsx(name),
        basket_id: KVI,
        region_id: MOCK_REGIONS[0]?.id ?? "",
        wave_date: date,
      });
    await expect(upload("2026-11-30")).rejects.toMatchObject({
      code: "CONFLICT",
      details: { reason: "collected_wave_exists" },
    });
    await expect(upload("2026-10-05")).rejects.toMatchObject({
      details: { reason: "history_wave_exists" },
    });
    const broken = await upload("2026-09-07", "KVI error.xlsx");
    expect(broken.can_apply).toBe(false);
    await expect(api.applyHistoryImport(broken.id)).rejects.toMatchObject({
      code: "IMPORT_HAS_ERRORS",
    });
  });
});
