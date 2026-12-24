import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { AZIZ_ID, renderOperatorProfile } from "@/test/operators";
import { signIn } from "@/test/sign-in";

/** Шахзод Рахимов — оператор Самарканда (сид мока), недоступный менеджеру Ташкента. */
const SAMARKAND_OPERATOR_ID = "0194a1b2-7c3d-7e8f-9a0b-000900000102";

describe("Профиль оператора (AD-5.09)", () => {
  it("шапка, информация, доступ с журналом, маркеты за волну", async () => {
    await signIn("r.saidov");
    renderOperatorProfile();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Азиз Каримов" }),
    ).toBeInTheDocument();
    expect(await screen.findByText(i18n.t("operator_events.activated"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: i18n.t("operators.action_unlink") })).toBeVisible();
    expect(await screen.findAllByText(/Сеть Б · Юнусабад/)).not.toHaveLength(0);
  });

  it("отвязка из профиля: подтверждение и вызов API", async () => {
    await signIn("r.saidov");
    const revoke = vi.spyOn(currentTestAdminApi(), "revokeOperatorAccess");
    renderOperatorProfile();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: i18n.t("operators.action_unlink") }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: i18n.t("operators.unlink_confirm") }),
    );
    await waitFor(() => expect(revoke).toHaveBeenCalledOnce());
  });

  it("статистика: переключение периода меняет запрос (месяц → 3 месяца, шаг — месяцы)", async () => {
    await signIn("r.saidov");
    const stats = vi.spyOn(currentTestAdminApi(), "getOperatorStats");
    renderOperatorProfile();
    const user = userEvent.setup();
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
    renderOperatorProfile();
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

  it("объясняет постоянные и разовые маркеты, а под закрытым выбором — почему он закрыт", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const stores = await api.listStores({ page: 1 });
    vi.spyOn(api, "listStores").mockResolvedValue({ ...stores, items: [] });
    renderOperatorProfile();
    expect(await screen.findByText(i18n.t("operator_markets.permanent_hint"))).toBeVisible();
    expect(screen.getByText(i18n.t("operator_markets.one_time_hint"))).toBeVisible();
    expect(await screen.findByText(i18n.t("operator_markets.none_in_region"))).toBeVisible();
  });

  it("оператор в архиве: вместо назначений — почему их нет", async () => {
    await signIn("r.saidov");
    const { id } = await currentTestAdminApi().revokeOperatorAccess(AZIZ_ID);
    renderOperatorProfile(id);
    expect(await screen.findByText(i18n.t("operator_markets.disabled_text"))).toBeVisible();
    expect(screen.queryByText(i18n.t("operator_markets.permanent_hint"))).toBeNull();
  });
});
