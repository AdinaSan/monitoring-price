import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { reviewPath } from "@/shared/config/routes";
import { i18n } from "@/shared/i18n";
import { dashboardNow, nowCollection } from "@/test/dashboard-now";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { RunningCollections } from "./RunningCollections";

const ENDED = "2026-12-22T19:00:00.000Z";
const LATER = "2026-12-25T19:00:00.000Z";

describe("«Сборы сейчас»", () => {
  it("строка на каждый сбор: подпись, ход, срок и ссылка на сбор в «Проверке»", async () => {
    await signIn("r.saidov");
    const collections = [
      nowCollection({
        wave_id: "today",
        tasks: { collected: 3, approved: 1, in_progress: 2 },
      }),
      nowCollection({ wave_id: "left", ends_at: LATER, days_left: 2, tasks: { not_started: 6 } }),
      nowCollection({
        wave_id: "passed",
        ends_at: ENDED,
        status: "closed",
        days_left: null,
        tasks: { collected: 4, not_collected: 2 },
      }),
      nowCollection({
        wave_id: "closed",
        ends_at: LATER,
        status: "closed",
        days_left: null,
        tasks: { collected: 5, not_collected: 1 },
      }),
      nowCollection({ wave_id: "done", tasks: { collected: 5, approved: 1 } }),
    ];
    renderPage(<RunningCollections now={dashboardNow({ collections })} />, "/");

    const rows = await screen.findAllByRole("link");
    expect(rows.map((row) => row.getAttribute("href"))).toEqual(
      collections.map((item) => reviewPath(item.wave_id)),
    );
    const [today, left, passed, closed, done] = rows;
    expect(today).toHaveTextContent("Собрано 4 из 6 маркетов · утверждено 1");
    expect(today).toHaveTextContent(i18n.t("dashboard_screen.deadline_today"));
    expect(today).toHaveTextContent(/KVI · 21.*23/);
    expect(left).toHaveTextContent("Осталось 2 дня");
    expect(passed).toHaveTextContent(i18n.t("dashboard_screen.deadline_passed"));
    expect(closed).toHaveTextContent(i18n.t("dashboard_screen.deadline_closed"));
    expect(done).toHaveTextContent(i18n.t("dashboard_screen.deadline_all_collected"));
  });
});
