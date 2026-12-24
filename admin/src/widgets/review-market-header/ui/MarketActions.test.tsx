import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ReviewStore } from "@/shared/api";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { MarketActions } from "./MarketActions";

const t = i18n.t.bind(i18n);
const NOTHING_LEFT = { clean: 0, openRemarks: 0 };

/** Собранный маркет мока, готовый к передаче: правила сервера для текущего сотрудника — в `approve_block`. */
async function readyStore(login: string, approveBlock: ReviewStore["approve_block"]) {
  await signIn(login);
  const api = currentTestAdminApi();
  const [wave] = (await api.listWaves({ page: 1, page_size: 1 })).items;
  const [store] = await api.listReviewStores({ wave_id: wave?.id ?? "" });
  if (!store) throw new Error("В моке нет маркетов для проверки");
  return {
    ...store,
    status: "collected",
    sent_to_approval_at: null,
    sent_to_approval_by: null,
    send_block: null,
    approve_block: approveBlock,
  } satisfies ReviewStore;
}

function show(store: ReviewStore, summary = NOTHING_LEFT) {
  renderPage(
    <MarketActions store={store} summary={summary} accepting={false} onAcceptClean={() => null} />,
    "/review",
  );
}

describe("MarketActions: главное действие по маркету", () => {
  it("менеджер, у которого всё проверено, передаёт маркет на утверждение", async () => {
    show(await readyStore("m.tursunova", "not_sent"));
    expect(
      await screen.findByRole("button", { name: t("review_screen.send_to_approval") }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t("review_screen.approve_market") })).toBeNull();
    expect(screen.getByText(t("review_screen.hint_ready"))).toBeInTheDocument();
  });

  it("суперадмин утверждает готовый маркет сам, без передачи (Q-62)", async () => {
    show(await readyStore("r.saidov", null));
    expect(
      await screen.findByRole("button", { name: t("review_screen.approve_market") }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t("review_screen.send_to_approval") })).toBeNull();
    expect(screen.getByText(t("review_screen.hint_ready_approve"))).toBeInTheDocument();
  });

  it("пока есть строки без замечаний — кнопка «Принять без замечаний» и подсказка, что потом", async () => {
    show(await readyStore("m.tursunova", "not_sent"), { clean: 6, openRemarks: 2 });
    expect(
      await screen.findByRole("button", { name: t("review_screen.accept_clean", { count: 6 }) }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t("review_screen.hint_then_remarks", { count: 2 })),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t("review_screen.send_to_approval") })).toBeNull();
  });
});
