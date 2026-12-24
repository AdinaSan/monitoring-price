import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ReviewStore } from "@/shared/api";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { ReviewPage } from "./ReviewPage";

/** Маркеты мока (`review-seed`). */
const WITH_REMARKS = "Сеть Б · Сиаб";
const UNFINISHED = "Makro · Алмазар";
const READY = "Havas · Яшнабад";
const SENT = "Havas · Сергели";
const APPROVED = "Makro · Самарканд центр";
const IN_REWORK = "Makro · Чиланзар";
const SOUR_CREAM = "Сметана 20% 400 г";
const BUTTER = "Масло сливочное 82% 180 г";

const nameOf = (store: ReviewStore) => `${store.store.chain_name} · ${store.store.name}`;

/** Открывает маркет по ссылке, как с дашборда: сбор и маркет в адресе. */
async function openMarket(login: string, name: string, change: Partial<ReviewStore> = {}) {
  await signIn(login);
  const api = currentTestAdminApi();
  const [wave] = (await api.listWaves({ page: 1, page_size: 1 })).items;
  const list = api.listReviewStores;
  const store = (await list({ wave_id: wave?.id ?? "" })).find((item) => nameOf(item) === name);
  if (!wave || !store) throw new Error(`В моке нет маркета ${name}`);
  if (Object.keys(change).length > 0) {
    vi.spyOn(api, "listReviewStores").mockImplementation(async (query) =>
      (await list(query)).map((item) => (nameOf(item) === name ? { ...item, ...change } : item)),
    );
  }
  renderPage(<ReviewPage />, `/review?wave=${wave.id}&market=${store.task_id}`);
  await screen.findByRole("navigation", { name: t("review_steps.steps_label") });
  return userEvent.setup();
}

const steps = () => screen.getByRole("navigation", { name: t("review_steps.steps_label") });
const step = (key: "remarks" | "clean" | "result") =>
  within(steps()).getByRole("button", { name: new RegExp(t(`review_steps.step_${key}`)) });
const button = (name: string) => screen.queryByRole("button", { name });
const summary = () => screen.getByRole("region", { name: t("review_steps.summary_title") });
const card = (sku: string) => screen.getByRole("article", { name: sku });

describe("«Проверка» по шагам: замечания", () => {
  it("открывается первый шаг с работой; решённая карточка сворачивается, счётчик уменьшается", async () => {
    const user = await openMarket("r.saidov", WITH_REMARKS);
    expect(step("remarks")).toHaveAttribute("aria-current", "step");
    expect(
      screen.getAllByText(t("review_steps.remarks_left", { count: 2, total: 2 })),
    ).not.toHaveLength(0);

    await user.click(
      within(card(SOUR_CREAM)).getByRole("button", { name: t("review_screen.price_ok") }),
    );
    expect(await within(card(SOUR_CREAM)).findByText(/^Принято: 32.900/)).toBeInTheDocument();
    expect(
      screen.getAllByText(t("review_steps.remarks_left", { count: 1, total: 2 })),
    ).not.toHaveLength(0);
    // Шаг сам не переключается: дальше ведёт «Далее».
    expect(step("remarks")).toHaveAttribute("aria-current", "step");
  });

  it("исправленная цена видна в строке и в «Итоге»; решение можно изменить", async () => {
    const user = await openMarket("r.saidov", WITH_REMARKS);
    const butter = within(card(BUTTER));
    await user.click(butter.getByRole("button", { name: t("review_screen.fix_price") }));
    await user.type(butter.getByLabelText(t("review_screen.fix_price_label")), "29000");
    await user.click(butter.getByRole("button", { name: t("actions.save") }));
    expect(await within(card(BUTTER)).findByText(/^Цена исправлена: 29.000/)).toBeInTheDocument();

    await user.click(step("result"));
    const fixed = screen.getByText(t("review_steps.num_fixed")).closest("div");
    expect(fixed).toHaveTextContent(/^Исправлено по замечаниям1$/);

    await user.click(step("remarks"));
    await user.click(
      screen.getByRole("button", { name: t("review_steps.change_of", { name: BUTTER }) }),
    );
    const again = within(card(BUTTER));
    expect(again.queryByRole("button", { name: t("review_screen.price_ok") })).toBeNull();
    expect(again.getByRole("button", { name: t("review_screen.return_short") })).toBeEnabled();
    await user.click(again.getByRole("button", { name: t("actions.cancel") }));
    expect(within(card(BUTTER)).getByText(/^Цена исправлена/)).toBeInTheDocument();
  });

  it("возвращённая строка ждёт оператора и не держит на шаге", async () => {
    await openMarket("m.tursunova", IN_REWORK);
    expect(screen.getByText(t("review_steps.decided_waiting"))).toBeInTheDocument();
    expect(screen.getByText(t("review_steps.waiting_note", { count: 1 }))).toBeInTheDocument();
    expect(button(t("review_steps.next"))).toBeEnabled();
  });
});

describe("«Проверка» по шагам: без замечаний", () => {
  it("все принимаются одной кнопкой, список свёрнут", async () => {
    const user = await openMarket("m.tursunova", UNFINISHED);
    await user.click(step("clean"));
    expect(screen.getByText(t("review_steps.clean_left", { count: 22 }))).toBeInTheDocument();
    expect(screen.queryByText(t("row_status.entered"))).toBeNull();
    await user.click(
      screen.getByRole("button", { name: t("review_steps.accept_all", { count: 22 }) }),
    );
    expect(
      await screen.findByText(t("review_screen.bulk_accepted", { count: 22 })),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByText(t("review_steps.clean_accepted", { count: 22 }))).not.toHaveLength(
        0,
      ),
    );
    expect(button(t("review_steps.next"))).toBeEnabled();
    await user.click(screen.getByRole("button", { name: t("review_steps.show_rows") }));
    expect(screen.getAllByText(t("row_status.office_checked"))).toHaveLength(22);
  });
});

describe("«Проверка» по шагам: итог", () => {
  const SEND = "Передать на утверждение";
  const APPROVE = "Утвердить маркет";

  it("менеджер передаёт готовый маркет и видит, что дальше", async () => {
    const user = await openMarket("m.tursunova", READY);
    expect(step("result")).toHaveAttribute("aria-current", "step");
    expect(button(APPROVE)).toBeNull();
    await user.click(screen.getByRole("button", { name: SEND }));
    expect(await screen.findByText(/^Передал\(а\) Малика/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t("review_screen.open_export") })).toBeInTheDocument();
    expect(button(SEND)).toBeNull();
    await user.click(screen.getByRole("button", { name: t("review_steps.next_market") }));
    expect(
      await screen.findByRole("heading", { name: "Сеть Б · Юнусабад", level: 2 }),
    ).toBeInTheDocument();
  });

  it("суперадмин утверждает готовый маркет в один шаг (Q-62)", async () => {
    const user = await openMarket("r.saidov", READY);
    expect(button(SEND)).toBeNull();
    await user.click(screen.getByRole("button", { name: APPROVE }));
    expect(await screen.findByText(t("review_steps.approved_text"))).toBeInTheDocument();
  });

  it("утверждающему переданный маркет открывается на «Итоге» с кнопкой «Утвердить маркет»", async () => {
    await openMarket("l.nuriddinova", SENT);
    expect(button(APPROVE)).toBeEnabled();
  });

  it("четыре глаза: сервер запретил — причина словами, кнопки нет", async () => {
    await openMarket("l.nuriddinova", SENT, { approve_block: "four_eyes" });
    expect(screen.getByText(t("review_screen.approve_four_eyes"))).toBeInTheDocument();
    expect(button(APPROVE)).toBeNull();
  });

  it("78 товаров не отмечены: список свёрнут, сначала — свои шаги, кнопки передачи пока нет", async () => {
    const user = await openMarket("m.tursunova", UNFINISHED);
    await user.click(step("result"));
    expect(screen.getByText(t("review_steps.out_remarks", { count: 1 }))).toBeInTheDocument();
    expect(button(SEND)).toBeNull();
    expect(screen.queryByText(t("row_status.not_marked"))).toBeNull();
    await user.click(
      screen.getByRole("button", { name: t("review_steps.not_marked_show", { count: 78 }) }),
    );
    expect(screen.getAllByText(t("row_status.not_marked"))).toHaveLength(78);
  });

  it("маркет с неотмеченными товарами передаётся после подтверждения (Q-68)", async () => {
    const user = await openMarket("m.tursunova", UNFINISHED);
    const api = currentTestAdminApi();
    const sent = vi.spyOn(api, "sendToApproval");
    // Шаг 1: единственное замечание; шаг 2: принять остальные.
    await user.click(screen.getByRole("button", { name: t("review_screen.price_ok") }));
    await user.click(step("clean"));
    await user.click(
      screen.getByRole("button", { name: t("review_steps.accept_all", { count: 22 }) }),
    );
    await waitFor(() =>
      expect(screen.getAllByText(t("review_steps.clean_accepted", { count: 22 }))).not.toHaveLength(
        0,
      ),
    );
    await user.click(step("result"));
    expect(
      await screen.findByText(t("review_steps.ready_partial_send", { count: 78 })),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: SEND }));
    // Без согласия ничего не уходит: сначала вопрос.
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(t("review_steps.partial_title", { count: 78 }));
    expect(sent).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: SEND }));
    expect(await screen.findByText(/^Передал\(а\) Малика/)).toBeInTheDocument();
    expect(sent).toHaveBeenCalledWith(expect.any(String), expect.any(Number), true);
  });

  it("утверждённый маркет — только факты: ни решений, ни «Принять все»", async () => {
    const user = await openMarket("r.saidov", APPROVED);
    expect(screen.getByText(t("review_steps.approved_text"))).toBeInTheDocument();
    expect(within(summary()).getByText(t("review_steps.sum_approved"))).toBeInTheDocument();
    await user.click(step("remarks"));
    expect(screen.getByText(SOUR_CREAM)).toBeInTheDocument();
    for (const key of ["price_ok", "fix_price", "return_short"] as const) {
      expect(button(t(`review_screen.${key}`))).toBeNull();
    }
    expect(button(t("review_steps.change_of", { name: SOUR_CREAM }))).toBeNull();
    await user.click(step("clean"));
    expect(screen.queryByRole("button", { name: /^Принять все/ })).toBeNull();
  });
});
