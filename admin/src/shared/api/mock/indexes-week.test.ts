import { describe, expect, it } from "vitest";
import type { IndexRow, MockIndexWave } from "./indexes-state";
import { representWeek } from "./indexes-week";

const source = (id: string, day: number, regionId: string | null = null): MockIndexWave => ({
  wave: {
    id,
    basket_id: "kvi",
    source: regionId === null ? "collected" : "imported",
    iso_year: 2026,
    number: 49,
    starts_at: `2026-12-0${String(day)}T00:00:00+05:00`,
    ends_at: null,
    region_id: regionId,
  },
  basketCode: "KVI",
  active: false,
  regionIds: ["tash"],
});

const row = (approved: boolean, competitorPrice: number | null): IndexRow => ({
  regionId: "tash",
  chainId: "makro",
  item: {
    sku: { id: "s", code: "1", name: "SKU" },
    categoryId: null,
    km: null,
    ourPrice: 100,
    volume: 1,
  },
  ourPrice: 100,
  competitorPrice,
  analog: false,
  approved,
  pendingCheck: false,
});

const OFFICIAL = { official: true, exactOnly: false };
const DRAFT = { official: false, exactOnly: false };

describe("мок: несколько сборов корзины за неделю", () => {
  const rows: Record<string, IndexRow[]> = {
    early: [row(true, 110)],
    late: [row(false, 120)],
    empty: [row(true, null)],
  };
  const rowsOf = (item: MockIndexWave) => rows[item.wave.id] ?? [];

  it("последний сбор с ценами в запрошенном режиме, строки не складываются", () => {
    const members = [source("early", 1), source("late", 2), source("empty", 3)];
    const official = representWeek(members, OFFICIAL, rowsOf);
    expect(official.shown?.wave.id).toBe("early");
    expect(official.rows).toHaveLength(1);
    expect(representWeek(members, DRAFT, rowsOf).shown?.wave.id).toBe("late");
  });

  it("цен нет ни в одном — последний начатый", () => {
    const members = [source("empty", 1), source("late", 2)];
    expect(representWeek(members, OFFICIAL, rowsOf).shown?.wave.id).toBe("late");
  });

  it("загруженные из Excel входят все, общего сбора у них нет", () => {
    const week = representWeek([source("h1", 1, "tash"), source("h2", 1, "sam")], OFFICIAL, rowsOf);
    expect(week.waves).toHaveLength(2);
    expect(week.shown).toBeNull();
  });
});
