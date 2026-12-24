import { describe, expect, it } from "vitest";
import type { IndexTrend } from "@/shared/api";
import { piTicks, singlePoint, trendSeries, type TrendDatum } from "./trend-series";

const trend: IndexTrend = {
  basket_id: "kvi",
  chain_id: null,
  official: true,
  exact_only: false,
  region_id: null,
  formula: "f",
  formula_version: 1,
  points: [
    { iso_year: 2026, number: 47, starts_at: "", source: "imported", wave_ids: ["h1"] },
    { iso_year: 2026, number: 48, starts_at: "", source: "collected", wave_ids: ["w1"] },
  ],
  items: [
    {
      iso_year: 2026,
      number: 47,
      chain_id: "a",
      pi: 0.93,
      found: 1,
      total: 1,
      analog: 0,
      analog_share: 0,
    },
    {
      iso_year: 2026,
      number: 48,
      chain_id: "a",
      pi: 0.91,
      found: 1,
      total: 1,
      analog: 0,
      analog_share: 0,
    },
    {
      iso_year: 2026,
      number: 48,
      chain_id: "b",
      pi: 1.07,
      found: 1,
      total: 1,
      analog: 0,
      analog_share: 0,
    },
  ],
};

describe("тренд PI: серии и деления оси", () => {
  it("серия на сеть, точка на неделю; нет данных — null, пометка «загружено»", () => {
    const { series, data } = trendSeries(trend, (n) => `В${String(n)}`);
    expect(series.map((line) => line.chainId)).toEqual(["a", "b"]);
    expect(data.map((point) => point.label)).toEqual(["В47", "В48"]);
    expect(data.map((point) => point.key)).toEqual(["2026-47", "2026-48"]);
    expect(data[0]).toMatchObject({ imported: true, values: { s0: 0.93, s1: null } });
    expect(data[1]?.values).toEqual({ s0: 0.91, s1: 1.07 });
  });

  it("деления с шагом 0,05 захватывают значения и паритет", () => {
    const { data } = trendSeries(trend, String);
    const ticks = piTicks(data).map((value) => Number(value.toFixed(2)));
    expect(ticks).toEqual([0.9, 0.95, 1, 1.05, 1.1]);
  });
});

describe("сколько недель с PI", () => {
  const point = (number: number, pi: number | null): TrendDatum => ({
    key: String(number),
    label: String(number),
    number,
    imported: false,
    values: { a: pi },
  });
  it("единственная неделя с PI — точка, иначе `null`", () => {
    expect(singlePoint([point(51, null), point(52, 1.02)])?.number).toBe(52);
    expect(singlePoint([point(51, 1), point(52, 1.02)])).toBeNull();
  });
});
