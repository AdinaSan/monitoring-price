import { ApiError } from "@pm/api-client";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { freezeToday, pickDate } from "@/test/calendar";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketWizard } from "./BasketWizard";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const next = (user: UserEvent) => user.click(button(t("basket_wizard.next")));
const step = (name: string) => screen.findByRole("heading", { level: 2, name });
const summary = () => screen.getByRole("region", { name: t("basket_wizard.summary_title") });

async function openWizard() {
  await renderSettingsScreen(<BasketWizard />);
  await step(t("basket_wizard.title_what"));
  return userEvent.setup();
}

async function fillWhat(user: UserEvent) {
  await user.click(button(t("sku_sets.name_skvi")));
  await next(user);
  await step(t("basket_wizard.title_where"));
}

/** Базар: одна строка, опорный магазин не нужен. */
async function fillWhere(user: UserEvent) {
  await user.click(screen.getByRole("checkbox", { name: /^Базар Чорсу/ }));
  await next(user);
  await step(t("basket_wizard.title_who"));
}

describe("Мастер корзины", () => {
  beforeEach(() => freezeToday("2026-12-07T06:00:00Z"));
  afterEach(() => vi.useRealTimers());

  it("«Что»: ошибки — только после попытки уйти; набор заполняет название и показывает состав", async () => {
    const user = await openWizard();
    expect(screen.queryByRole("alert")).toBeNull();
    await next(user);
    expect(screen.getByRole("alert")).toHaveTextContent(t("basket_wizard.err_set"));
    await user.click(button(t("sku_sets.name_kvi")));
    expect(screen.getByLabelText(t("basket_wizard.name_label"))).toHaveValue("KVI");
    expect(await screen.findByText(/^В наборе KVI — \d+ товар/)).toBeInTheDocument();
    expect(screen.getByText(t("basket_wizard.missing_text"))).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(button(t("basket_wizard.set_show")));
    expect(await screen.findByText("Молоко 3,2% 1 л")).toBeInTheDocument();
  });

  it("свой список: категория целиком и часть, поиск по справочнику", async () => {
    const user = await openWizard();
    await user.click(screen.getByRole("radio", { name: t("basket_wizard.kind_once") }));
    const dairy = await screen.findByRole("checkbox", { name: /^Молочные продукты/ });
    await user.click(dairy);
    await waitFor(() => expect(dairy).toBeChecked());
    await user.click(button(t("basket_wizard.group_toggle", { name: "Молочные продукты" })));
    await user.click(await screen.findByRole("checkbox", { name: /^Молоко 3,2% 1 л100007/ }));
    expect(dairy).toHaveAttribute("aria-checked", "mixed");

    await user.type(screen.getByLabelText(t("basket_wizard.sku_search_label")), "нет такого");
    expect(await screen.findByText(t("basket_wizard.sku_none"))).toBeInTheDocument();
  });

  it("файл с кодами пополняет список; ненайденные коды названы", async () => {
    const user = await openWizard();
    await user.click(button(t("basket_wizard.set_own")));
    await user.click(screen.getByRole("radio", { name: t("basket_wizard.mode_file") }));
    await user.upload(screen.getByTestId("xlsx-input"), new File(["x"], "skus.xlsx"));
    expect(
      await screen.findByText(t("basket_wizard.file_added", { count: 7 })),
    ).toBeInTheDocument();
    expect(screen.getByText(t("basket_wizard.file_unknown", { count: 1 }))).toBeInTheDocument();
    expect(screen.getByText("999001")).toBeInTheDocument();
    expect(await within(summary()).findByText("Свой список · 7 SKU")).toBeInTheDocument();
  });

  it("«Где»: сеть отмечает все регионы и просит наш магазин в каждом", async () => {
    const user = await openWizard();
    await fillWhat(user);
    const chain = screen.getByRole("checkbox", { name: /^Сеть А/ });
    await user.click(chain);
    expect(screen.getByText(/Оператор идёт в Сеть А · Чиланзар/)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /^Самаркандская/ }));
    expect(chain).toHaveAttribute("aria-checked", "mixed");
    await next(user);
    expect(screen.getByRole("alert")).toHaveTextContent(
      t("basket_wizard.err_anchor", { region: "г. Ташкент" }),
    );
    await user.click(screen.getByRole("combobox", { name: /^г\. Ташкент/ }));
    await user.click(await screen.findByRole("option", { name: /K097/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Ферганская/);
  });

  it("«Кто»: без маркетов — переход к «Где», с маркетами — операторы этих регионов", async () => {
    const user = await openWizard();
    await user.click(button(new RegExp(`${t("basket_wizard.step_who")}$`)));
    await user.click(button(t("basket_wizard.who_where_action")));
    await step(t("basket_wizard.title_where"));
    await fillWhere(user);
    expect(screen.getByRole("checkbox", { name: /Азиз Каримов/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Мадина Хасанова/ })).toBeNull();
    expect(screen.getByText(/^Скрыто: \d+ оператор/)).toBeInTheDocument();
  });

  it("«Когда» и запуск: всё уходит одним запросом", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "setupBasket");
    const user = await openWizard();
    await fillWhat(user);
    await fillWhere(user);
    await user.click(screen.getByRole("checkbox", { name: /Азиз Каримов/ }));
    await next(user);
    await step(t("basket_wizard.title_when"));
    expect(button(t("basket_wizard.launch"))).toBeDisabled();
    await pickDate(user, t("baskets.f_start"), "14 декабря");
    await pickDate(user, t("baskets.f_end"), "16 декабря");
    expect(screen.getByText(/«SKVI · 14–16 дек».*номер недели: 51/)).toBeInTheDocument();
    expect(screen.getByText(t("basket_wizard.all_ready"))).toBeInTheDocument();
    await user.click(button(t("basket_wizard.launch")));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "SKVI",
          composition: { composition: "set", set_code: "skvi" },
          schedule: {
            frequency: "week",
            start_date: "2026-12-14",
            end_date: "2026-12-16",
            is_active: true,
          },
        }),
      ),
    );
  });

  it("ошибка сервера открывает свой шаг и показывает сообщение", async () => {
    vi.spyOn(currentTestAdminApi(), "setupBasket").mockRejectedValue(
      new ApiError({
        status: 404,
        requestId: null,
        body: {
          code: "NOT_FOUND",
          message_ru: "Оператор не найден",
          message_uz: "—",
          message_en: "—",
          details: { field: "operator_ids" },
        },
      }),
    );
    const user = await openWizard();
    await user.click(button(t("sku_sets.name_kvi")));
    await user.click(button(t("basket_wizard.save_draft")));
    expect(await screen.findByText("Оператор не найден")).toBeInTheDocument();
    await step(t("basket_wizard.title_who"));
  });

  it("без названия черновик не сохраняется: спрашиваем, уходить ли", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "setupBasket");
    const user = await openWizard();
    await user.click(screen.getByRole("radio", { name: t("basket_wizard.kind_once") }));
    await user.click(button(t("basket_wizard.save_draft")));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: t("basket_wizard.leave_stay") }));
    expect(await step(t("basket_wizard.title_what"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});
