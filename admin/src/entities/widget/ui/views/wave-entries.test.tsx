import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RegionComparisonWidget, WaveCoverageWidget } from "@/shared/api";
import { renderWithProviders } from "@/test/render";
import { RegionComparisonView } from "./RegionComparisonView";
import { WaveCoverageView } from "./WaveCoverageView";

const basket = { id: "kvi-id", code: "KVI", name: "KVI" };

/** Два сбора одной корзины в одной неделе: 21–23 и 24–26 декабря (по Ташкенту). */
const entries = [
  { wave_id: "first", starts_at: "2026-12-20T19:00:00.000Z", ends_at: "2026-12-23T19:00:00.000Z" },
  { wave_id: "second", starts_at: "2026-12-23T19:00:00.000Z", ends_at: "2026-12-26T19:00:00.000Z" },
].map((entry) => ({ ...entry, basket }));

const wave: NonNullable<WaveCoverageWidget["wave"]> = {
  iso_year: 2026,
  number: 52,
  starts_at: "2026-12-20T19:00:00.000Z",
  ends_at: "2026-12-26T19:00:00.000Z",
  waves: [],
};

const tasks = {
  total: 1,
  not_started: 1,
  in_progress: 0,
  collected: 0,
  not_collected: 0,
  rework: 0,
  approved: 0,
};

const share = { tasks, collected_percent: 0, approved_percent: 0 };

const coverage = (baskets: typeof entries): WaveCoverageWidget => ({
  type: "wave_coverage",
  empty_reason: null,
  wave,
  ...share,
  stores: 1,
  baskets: baskets.map((entry) => ({ ...entry, ...share })),
});

const comparison: RegionComparisonWidget = {
  type: "region_comparison",
  empty_reason: null,
  wave,
  baskets: entries.map((entry) => ({
    ...entry,
    common_skus: 1,
    regions: [
      {
        region: { id: "tashkent", name_ru: "Ташкент", name_uz: "Toshkent", name_en: "Tashkent" },
        cost: 14_000,
        cost_all_found: 14_000,
        skus_found: 1,
      },
    ],
  })),
};

describe("виджеты «по сборам»: два сбора корзины в неделе", () => {
  const error = vi.spyOn(console, "error");
  afterEach(() => error.mockClear());

  it("«Покрытие»: у каждого сбора своя подпись со сроком, без дублей ключей", () => {
    renderWithProviders(<WaveCoverageView data={coverage(entries)} />);
    expect(screen.getByRole("progressbar", { name: /^KVI · 21–23/ })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /^KVI · 24–26/ })).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });

  it("«Покрытие»: один сбор корзины — только название", () => {
    renderWithProviders(<WaveCoverageView data={coverage(entries.slice(0, 1))} />);
    expect(screen.getByRole("progressbar", { name: "KVI" })).toBeInTheDocument();
  });

  it("«Сравнение регионов»: два блока с периодами, без дублей ключей", () => {
    renderWithProviders(<RegionComparisonView data={comparison} />);
    expect(screen.getByRole("heading", { name: /^KVI · 21–23/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^KVI · 24–26/ })).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });
});
