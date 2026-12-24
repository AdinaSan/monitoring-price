import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DashboardAttention, DashboardAttentionRow } from "@/shared/api";
import { reviewPath, skuPath } from "@/shared/config/routes";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { dashboardNow, nowCollection } from "@/test/dashboard-now";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { AttentionCard } from "./AttentionCard";

const EMPTY: DashboardAttention = {
  wave: null,
  rows: { total: 0, items: [] },
  markets: {
    total: 0,
    by_kind: { overdue: 0, not_collected: 0, rework: 0, stuck: 0 },
    items: [],
  },
};
const ROW: DashboardAttentionRow = {
  id: "row-1",
  version: 1,
  task_id: "task-1",
  wave_id: "wave-1",
  region_id: "region-1",
  status: "attention",
  warnings: ["price_deviation"],
  sku: { id: "sku-1", code: "1", name: "Сахар 1 кг" },
  store: { id: "store-1", name: "Чиланзар", chain_name: "Makro", kind: "chain" },
  operator: null,
  shelf_price: 18_000,
  previous_price: 13_500,
  deviation_percent: 33.3,
  entered_at: null,
};

async function show(attention: DashboardAttention, now = dashboardNow()) {
  await signIn("r.saidov");
  const load = vi
    .spyOn(currentTestAdminApi(), "getDashboardAttention")
    .mockResolvedValue(attention);
  renderPage(<AttentionCard query={{}} now={now} />, "/");
  return load;
}

describe("Карточка «Требуют внимания»", () => {
  it("открывает вкладку, где есть что смотреть; строка ведёт на свой маркет", async () => {
    const load = await show({ ...EMPTY, rows: { total: 1, items: [ROW] } });
    expect(await screen.findByText(ROW.sku.name)).toBeInTheDocument();
    const market = `${ROW.store.chain_name} · ${ROW.store.name}`;
    const review = reviewPath("wave-1", "task-1");
    expect(screen.getByRole("link", { name: market })).toHaveAttribute("href", review);
    expect(
      screen.getByRole("link", {
        name: i18n.t("dashboard_screen.attention_review_aria", {
          name: `${ROW.sku.name}, ${market}`,
        }),
      }),
    ).toHaveAttribute("href", review);
    expect(screen.getByRole("link", { name: ROW.sku.name })).toHaveAttribute(
      "href",
      skuPath(ROW.sku.id),
    );
    expect(load).toHaveBeenCalledWith(expect.objectContaining({ current: "true" }));
  });

  it("замечаний нет — говорит, сколько маркетов собрано", async () => {
    await show(EMPTY);
    expect(
      await screen.findByText(
        i18n.t("dashboard_screen.attention_none", { collected: "6", total: "6" }),
      ),
    ).toBeInTheDocument();
  });

  it("ничего не собрано — не говорит, что всё проверено", async () => {
    await show(
      EMPTY,
      dashboardNow({ collections: [nowCollection({ tasks: { not_started: 6 } })] }),
    );
    expect(
      await screen.findByText(i18n.t("dashboard_screen.attention_none_yet")),
    ).toBeInTheDocument();
  });
});
