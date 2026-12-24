import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DashboardNow } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { i18n } from "@/shared/i18n";
import { dashboardNow, nowCollection } from "@/test/dashboard-now";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { TodayTiles } from "./TodayTiles";

const target = (id: string) => ({ wave_id: `wave-${id}`, task_id: `task-${id}` });
const BUSY = dashboardNow({
  to_review: { tasks: 3, first: target("review") },
  to_approve: { tasks: 2, first: target("approve") },
  attention: { rows: 7, tasks: 2, first: target("attention") },
  collecting: {
    tasks: 5,
    not_started: 1,
    in_progress: 3,
    rework: 1,
    due_today: 4,
    overdue: 0,
    first: target("collecting"),
  },
});

async function tiles(login: string, now: DashboardNow) {
  await signIn(login);
  renderPage(<TodayTiles now={now} />, "/");
  await screen.findByRole("region", { name: i18n.t("dashboard_screen.attention_title") });
}
const tile = (key: "tile_review" | "tile_approve" | "attention_title" | "tile_collecting") =>
  within(screen.getByRole("region", { name: i18n.t(`dashboard_screen.${key}`) }));

describe("Плитки «Что нужно сделать сегодня»", () => {
  it("числа и кнопки ведут на первый нужный маркет", async () => {
    await tiles("r.saidov", BUSY);
    const review = tile("tile_review");
    expect(review.getByText("3")).toBeInTheDocument();
    expect(
      review.getByRole("link", { name: i18n.t("dashboard_screen.tile_review_action") }),
    ).toHaveAttribute("href", reviewPath("wave-review", "task-review"));
    expect(
      review.getByRole("link", {
        name: i18n.t("dashboard_screen.tile_approve_also", { number: "2" }),
      }),
    ).toHaveAttribute("href", reviewPath("wave-approve", "task-approve"));

    const attention = tile("attention_title");
    expect(attention.getByText("7")).toBeInTheDocument();
    expect(attention.getByRole("link")).toHaveAttribute(
      "href",
      reviewPath("wave-attention", "task-attention"),
    );

    const collecting = tile("tile_collecting");
    expect(collecting.getByText("5")).toBeInTheDocument();
    expect(collecting.getByText("Не начали: 1 · срок сегодня: 4")).toBeInTheDocument();
    expect(
      collecting.getByRole("link", { name: i18n.t("dashboard_screen.tile_collecting_who") }),
    ).toHaveAttribute("href", reviewPath("wave-collecting", "task-collecting"));
  });

  it("менеджер без права утверждать не видит «Ждут утверждения»", async () => {
    await tiles("m.tursunova", BUSY);
    expect(tile("tile_review").getAllByRole("link")).toHaveLength(1);
  });

  it("у утверждающего главное число — сколько ждёт утверждения", async () => {
    await tiles("l.nuriddinova", BUSY);
    expect(
      screen.queryByRole("region", { name: i18n.t("dashboard_screen.tile_review") }),
    ).toBeNull();
    const approve = tile("tile_approve");
    expect(approve.getByText("2")).toBeInTheDocument();
    expect(approve.getByRole("link")).toHaveAttribute(
      "href",
      reviewPath("wave-approve", "task-approve"),
    );
  });

  it("нулевые состояния — словами и без кнопок", async () => {
    await tiles("r.saidov", dashboardNow());
    expect(screen.getByText(i18n.t("dashboard_screen.tile_review_none"))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("dashboard_screen.tile_attention_none"))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("dashboard_screen.tile_collecting_none"))).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("ничего не собрано — не говорим «всё проверено»", async () => {
    await tiles(
      "r.saidov",
      dashboardNow({ collections: [nowCollection({ tasks: { not_started: 6 } })] }),
    );
    // Так говорят обе плитки: «Ждут проверки» и «Требуют внимания».
    expect(screen.getAllByText(i18n.t("dashboard_screen.tile_nothing_collected"))).toHaveLength(2);
    expect(screen.queryByText(i18n.t("dashboard_screen.tile_attention_none"))).toBeNull();
    expect(screen.queryByText(i18n.t("dashboard_screen.tile_review_none"))).toBeNull();
  });
});
