import { describe, expect, it } from "vitest";
import { parseWeek, WEEK_LATEST } from "@/entities/dashboard";
import { readParams, writeParams } from "./index-params";
import { basketsOf, hasSeveralCollections, pickWave } from "./use-index-page";
import type { IndexWave } from "@/shared/api";

describe("параметры экрана «Индексы» в адресе", () => {
  it("по умолчанию: конкуренты, последняя волна, официальный PI", () => {
    expect(readParams(new URLSearchParams())).toEqual({
      tab: "competitors",
      week: WEEK_LATEST,
      draft: false,
      exact: false,
      basket: null,
    });
  });

  it("мусор в адресе не ломает экран", () => {
    const params = readParams(new URLSearchParams("tab=oops&week=abc&draft=yes"));
    expect(params).toMatchObject({ tab: "competitors", week: WEEK_LATEST, draft: false });
    expect(parseWeek("2026-49")).toEqual({ isoYear: 2026, number: 49 });
    expect(parseWeek(WEEK_LATEST)).toBeNull();
  });

  it("запись не трогает чужие параметры (регион шапки) и не пишет значения по умолчанию", () => {
    const next = writeParams(new URLSearchParams("region=all&draft=1"), {
      tab: "median",
      draft: false,
      week: "2026-48",
    });
    expect(next.get("region")).toBe("all");
    expect(next.get("tab")).toBe("median");
    expect(next.get("week")).toBe("2026-48");
    expect(next.has("draft")).toBe(false);
    expect(writeParams(next, { tab: "competitors" }).has("tab")).toBe(false);
  });
});

const wave = (id: string, basketId: string, regionId: string | null): IndexWave => ({
  id,
  basket_id: basketId,
  source: regionId === null ? "collected" : "imported",
  iso_year: 2026,
  number: 49,
  starts_at: "2026-11-30T00:00:00+05:00",
  ends_at: regionId === null ? "2026-12-03T00:00:00+05:00" : null,
  region_id: regionId,
});

describe("волна выбранной корзины", () => {
  const waves = [wave("w1", "kvi", null), wave("w2", "fp", "tash"), wave("w3", "fp", "sam")];
  const all = waves.map((item) => item.id);

  it("корзины недели — в порядке ответа, без повторов", () => {
    expect(basketsOf(waves)).toEqual(["kvi", "fp"]);
  });

  it("у загруженных из Excel берётся волна региона фильтра, иначе первая", () => {
    expect(pickWave(waves, all, "fp", "sam")?.id).toBe("w3");
    expect(pickWave(waves, all, "fp", undefined)?.id).toBe("w2");
    expect(pickWave(waves, all, "kvi", "sam")?.id).toBe("w1");
    expect(pickWave(waves, all, null, undefined)).toBeNull();
  });

  it("несколько сборов за неделю — тот, по которому посчитана таблица, а не первый в списке", () => {
    const twice = [wave("early", "kvi", null), wave("late", "kvi", null), ...waves.slice(1)];
    expect(pickWave(twice, ["late", "w2", "w3"], "kvi", undefined)?.id).toBe("late");
    expect(pickWave(twice, ["early", "w2", "w3"], "kvi", "sam")?.id).toBe("early");
    expect(hasSeveralCollections(twice, "kvi")).toBe(true);
    expect(hasSeveralCollections(twice, "fp")).toBe(false);
    expect(hasSeveralCollections(waves, "kvi")).toBe(false);
  });
});
