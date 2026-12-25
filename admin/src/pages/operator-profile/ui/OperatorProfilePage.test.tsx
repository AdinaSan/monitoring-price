import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { AZIZ_ID, renderOperatorProfile } from "@/test/operators";
import { signIn } from "@/test/sign-in";

/** Шахзод Рахимов — оператор Самарканда (сид мока), недоступный менеджеру Ташкента. */
const SAMARKAND_OPERATOR_ID = "0194a1b2-7c3d-7e8f-9a0b-000900000102";

const tab = (name: "markets" | "stats" | "access") =>
  screen.findByRole("tab", { name: i18n.t(`operator_profile.tab_${name}`) });

describe("Профиль оператора (AD-5.09)", () => {
  it("шапка: кто это, как связаться и что с ним сейчас; открыта вкладка «Маркеты»", async () => {
    await signIn("r.saidov");
    renderOperatorProfile();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Азиз Каримов" }),
    ).toBeInTheDocument();
    expect(screen.getByText("+998 90 111 00 01")).toBeVisible();
    expect(await screen.findByText(i18n.t("operators.status_offline"))).toBeVisible();
    expect(await tab("markets")).toHaveAttribute("aria-selected", "true");
    expect(await screen.findAllByText(/Сеть Б · Юнусабад/)).not.toHaveLength(0);
    expect(screen.queryByText(i18n.t("operators.journal"))).toBeNull();
    expect(screen.queryByText(i18n.t("operator_profile.kpi_visits"))).toBeNull();
  });

  it("вкладка «Доступ»: журнал и «Убрать в архив» с подтверждением", async () => {
    await signIn("r.saidov");
    const revoke = vi.spyOn(currentTestAdminApi(), "revokeOperatorAccess");
    renderOperatorProfile();
    const user = userEvent.setup();
    await user.click(await tab("access"));
    expect(await screen.findByText(i18n.t("operator_events.activated"))).toBeInTheDocument();
    await user.click(
      await screen.findByRole("button", { name: i18n.t("operators.action_unlink") }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: i18n.t("operators.unlink_confirm") }),
    );
    await waitFor(() => expect(revoke).toHaveBeenCalledOnce());
  });

  it("вкладка из адреса: по ссылке `?tab=access` сразу открыт журнал", async () => {
    await signIn("r.saidov");
    renderOperatorProfile(AZIZ_ID, "access");
    expect(await screen.findByText(i18n.t("operator_events.activated"))).toBeInTheDocument();
    expect(await tab("access")).toHaveAttribute("aria-selected", "true");
  });

  it("статистика: переключение периода меняет запрос (месяц → 3 месяца, шаг — месяцы)", async () => {
    await signIn("r.saidov");
    const stats = vi.spyOn(currentTestAdminApi(), "getOperatorStats");
    renderOperatorProfile();
    const user = userEvent.setup();
    await screen.findByRole("heading", { level: 1 });
    expect(stats).not.toHaveBeenCalled();
    await user.click(await tab("stats"));
    await screen.findByText(i18n.t("operator_profile.kpi_visits"));
    expect(stats.mock.calls.at(-1)?.[1]).toMatchObject({ group_by: "week" });
    await user.click(
      screen.getByRole("radio", { name: i18n.t("operator_profile.period_quarter") }),
    );
    await waitFor(() => expect(stats.mock.calls.at(-1)?.[1]).toMatchObject({ group_by: "month" }));
  });

  it("календарь визитов листается на месяц назад", async () => {
    await signIn("r.saidov");
    const calendar = vi.spyOn(currentTestAdminApi(), "getOperatorCalendar");
    renderOperatorProfile(AZIZ_ID, "stats");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: i18n.t("operator_profile.calendar_prev") }),
    );
    await waitFor(() => expect(calendar).toHaveBeenCalledTimes(2));
    expect(calendar.mock.calls[0]?.[1]).not.toBe(calendar.mock.calls[1]?.[1]);
  });

  it("чужой регион — ошибка «Нет доступа», без повтора", async () => {
    await signIn("m.tursunova");
    renderOperatorProfile(SAMARKAND_OPERATOR_ID);
    expect(await screen.findByText(i18n.t("no_access.title"))).toBeInTheDocument();
  });

  it("чем постоянные маркеты отличаются от разовых — в подсказке на заголовке, а не серым текстом", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const stores = await api.listStores({ page: 1 });
    vi.spyOn(api, "listStores").mockResolvedValue({ ...stores, items: [] });
    renderOperatorProfile();
    const permanent = await screen.findByRole("heading", {
      name: i18n.t("operator_markets.permanent"),
    });
    expect(screen.queryByText(i18n.t("operator_markets.permanent_hint"))).toBeNull();
    expect(screen.queryByText(i18n.t("operator_markets.one_time_hint"))).toBeNull();
    fireEvent.pointerEnter(permanent, { pointerType: "mouse" });
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      i18n.t("operator_markets.permanent_hint"),
    );
    expect(await screen.findByText(i18n.t("operator_markets.none_in_region"))).toBeVisible();
  });

  it("маркеты в сборе — один список: назначить свободный маркет и тут же снять", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const assign = vi.spyOn(api, "assignTask");
    const unassign = vi.spyOn(api, "unassignTask");
    renderOperatorProfile();
    const user = userEvent.setup();
    expect(await screen.findByText(i18n.t("operator_markets.no_tasks"))).toBeVisible();
    await user.click(
      await screen.findByRole("combobox", {
        name: new RegExp(i18n.t("operator_markets.assign_title")),
      }),
    );
    const [option] = await screen.findAllByRole("option");
    if (!option) throw new Error("в идущих сборах нет свободных маркетов");
    await user.click(option);
    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    expect(assign.mock.calls[0]?.[1]).toBe(AZIZ_ID);

    const section = screen.getByRole("region", { name: i18n.t("operator_profile.markets_title") });
    const remove = await within(section).findByRole("button", {
      name: new RegExp(`^${i18n.t("operator_markets.unassign")}:`),
    });
    expect(section).toHaveTextContent(i18n.t("operator_profile.kind_one_time"));
    expect(within(section).queryByText(i18n.t("operator_markets.no_tasks"))).toBeNull();
    await user.click(remove);
    await waitFor(() => expect(unassign).toHaveBeenCalledOnce());
    expect(await within(section).findByText(i18n.t("operator_markets.no_tasks"))).toBeVisible();
  });

  it("оператор в архиве: вместо назначений — почему их нет", async () => {
    await signIn("r.saidov");
    const { id } = await currentTestAdminApi().revokeOperatorAccess(AZIZ_ID);
    renderOperatorProfile(id);
    expect(await screen.findByText(i18n.t("operator_markets.disabled_text"))).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: i18n.t("operator_markets.permanent") }),
    ).toBeNull();
    expect(
      screen.queryByRole("combobox", {
        name: new RegExp(i18n.t("operator_markets.assign_title")),
      }),
    ).toBeNull();
  });
});
