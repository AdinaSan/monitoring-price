import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DashboardMatrix } from "@/shared/api";
import { basketPath, reviewPath } from "@/shared/config/routes";
import { i18n } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { MatrixCard } from "./MatrixCard";

const BASKET = { id: "basket-kvi", code: "KVI", name: "KVI" };
const FIRST = {
  id: "wave-1",
  basket: BASKET,
  starts_at: "2026-12-13T19:00:00.000Z",
  ends_at: "2026-12-16T19:00:00.000Z",
  status: "active",
} as const;
const SECOND = {
  ...FIRST,
  id: "wave-2",
  starts_at: "2026-12-16T19:00:00.000Z",
  ends_at: "2026-12-18T19:00:00.000Z",
} as const;

const cell = { basket_id: BASKET.id, operator: null, rows_total: 5, rows_marked: 0 };

const MATRIX: DashboardMatrix = {
  wave: {
    iso_year: 2026,
    number: 51,
    starts_at: FIRST.starts_at,
    ends_at: SECOND.ends_at,
    waves: [FIRST, SECOND],
  },
  items: [
    {
      store: { id: "store-1", name: "Чиланзар", chain_name: "Makro", kind: "chain" },
      region_id: "region-1",
      cells: [
        { ...cell, wave_id: FIRST.id, task_id: "task-1", status: "approved" },
        { ...cell, wave_id: SECOND.id, task_id: "task-2", status: "rework" },
      ],
    },
  ],
};

const caption = (wave: typeof FIRST | typeof SECOND) =>
  `KVI · ${wavePeriod(wave.starts_at, wave.ends_at, "ru")}`;

describe("Матрица покрытия: две волны корзины в одной неделе", () => {
  it("колонка на каждую волну с периодом и своим статусом, ключи не повторяются", async () => {
    await signIn("r.saidov");
    vi.spyOn(currentTestAdminApi(), "getDashboardMatrix").mockResolvedValue(MATRIX);
    const errors = vi.spyOn(console, "error");
    renderPage(<MatrixCard query={{}} />, "/");

    const table = await screen.findByRole("table");
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      i18n.t("dashboard_screen.matrix_store"),
      caption(FIRST),
      caption(SECOND),
    ]);
    const cells = within(table).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent(i18n.t("market_status.approved"));
    expect(cells[2]).toHaveTextContent(i18n.t("market_status.rework"));
    expect(
      within(table)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      basketPath(BASKET.id),
      basketPath(BASKET.id),
      // Название маркета — в первый сбор недели, статусы — каждый в свой.
      reviewPath(FIRST.id, "task-1"),
      reviewPath(FIRST.id, "task-1"),
      reviewPath(SECOND.id, "task-2"),
    ]);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
