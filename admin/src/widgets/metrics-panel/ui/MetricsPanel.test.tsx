import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { MetricsPanel } from "./MetricsPanel";

/** Проверка формулы уходит на сервер после паузы в наборе. */
const CHECK_WAIT_MS = 3000;

const actionsButton = (name: string) =>
  screen.findByRole("button", { name: `${t("settings_common.actions")}: ${name}` });

describe("Метрики и формулы: список", () => {
  it("стандартные метрики с версией и формулой, свои — отдельной группой", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    expect(await screen.findByText("Прайс-индекс (PI)")).toBeInTheDocument();
    expect(screen.getByText(t("metrics.group_standard"))).toBeInTheDocument();
    expect(screen.getByText(t("metrics.custom_empty"))).toBeInTheDocument();
    expect(
      screen.getByText(
        "SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText(t("metrics.version_badge", { version: 1 })).length).toBe(15);
    expect(screen.queryByText(t("metrics.customized"))).toBeNull();
    // Пояснение про версии — в подсказке у заголовка страницы, постоянной плашки нет.
    expect(screen.queryByText(t("metrics.version_help"))).toBeNull();
  });

  it("изменённая стандартная метрика помечена «Изменена» и показывает новую версию", async () => {
    await signIn(SUPER_LOGIN);
    await currentTestAdminApi().updateMetric("pi", { formula: "SUM(our_price, found)" });
    await renderSettingsScreen(<MetricsPanel />);
    expect(await screen.findByText(t("metrics.customized"))).toBeInTheDocument();
    expect(screen.getByText(t("metrics.version_badge", { version: 2 }))).toBeInTheDocument();
  });

  it("без права settings.manage нет добавления и меню действий", async () => {
    await renderSettingsScreen(<MetricsPanel />, READ_ONLY_LOGIN);
    await screen.findByText(t("metrics.lead"));
    expect(screen.queryByRole("button", { name: t("metrics.add") })).toBeNull();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.actions")) }),
    ).toBeNull();
  });
});

describe("Метрики и формулы: создание", () => {
  it("ошибка в формуле подсвечивается с понятным сообщением, подсказка вставляет функцию, верная формула сохраняется", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("metrics.add") }));
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(t("metrics.f_code")), "my_median");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_ru")), "Моя медиана");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_uz")), "Mening medianam");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_en")), "My median");

    const formula = within(dialog).getByLabelText(t("metrics.f_formula"));
    await user.type(formula, "SUM(price)");
    expect(
      await within(dialog).findByText(
        t("metrics.issue_unknown_name", { token: "price" }),
        {},
        { timeout: CHECK_WAIT_MS },
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("p", { selector: "mark" })).toBeInTheDocument();

    await user.clear(formula);
    await user.click(within(dialog).getByRole("tab", { name: t("metrics.hints_functions") }));
    await user.click(within(dialog).getByRole("button", { name: /^MEDIAN/ }));
    expect(formula).toHaveValue("MEDIAN()");
    // Курсор после вставки стоит между скобками — печатаем без клика, чтобы не сбросить его.
    await user.type(formula, "competitor_price, found", { skipClick: true });
    expect(formula).toHaveValue("MEDIAN(competitor_price, found)");
    // Верная формула: перевод в Excel — подсказка «так формула будет в Excel».
    expect(
      await within(dialog).findByText(/IFERROR\(MEDIAN/, {}, { timeout: CHECK_WAIT_MS }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(t("metrics.excel_hint"))).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Моя медиана")).toBeInTheDocument();
    expect(screen.queryByText(t("metrics.custom_empty"))).toBeNull();
  });

  it("занятый код — ошибка у поля кода, диалог остаётся открытым", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("metrics.add") }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(t("metrics.f_code")), "pi");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_ru")), "Дубль");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_uz")), "Dubl");
    await user.type(within(dialog).getByLabelText(t("metrics.f_name_en")), "Duplicate");
    await user.type(within(dialog).getByLabelText(t("metrics.f_formula")), "COUNT(found)");
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    expect(await within(dialog).findByText(t("metrics.code_taken"))).toBeInTheDocument();
  });
});

describe("Метрики и формулы: правка стандартной", () => {
  it("уровень стандартной метрики заблокирован, смена формулы предупреждает о новой версии и повышает её", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Прайс-индекс (PI)"));
    await user.click(await screen.findByRole("menuitem", { name: t("settings_common.edit") }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(t("metrics.f_level_fixed"))).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(t("metrics.f_code"))).toBeNull();

    const formula = within(dialog).getByLabelText(t("metrics.f_formula"));
    await user.clear(formula);
    await user.type(formula, "SUM(our_price, found)");
    expect(within(dialog).getByText(t("metrics.version_will_bump"))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText(t("metrics.version_badge", { version: 2 }))).toBeInTheDocument();
    expect(screen.getByText(t("metrics.customized"))).toBeInTheDocument();
  });

  it("предпросмотр на волне показывает значения по формату метрики с названиями сетей", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Прайс-индекс (PI)"));
    await user.click(await screen.findByRole("menuitem", { name: t("settings_common.edit") }));
    const dialog = await screen.findByRole("dialog");
    const run = await within(dialog).findByRole("button", { name: t("metrics.preview_run") });
    await waitFor(() => expect(run).toBeEnabled(), { timeout: CHECK_WAIT_MS });
    await user.click(run);
    expect((await within(dialog).findAllByText("Сеть А")).length).toBeGreaterThan(0);
    // PI: формат number, 2 знака → «0,99», а не «0,989467».
    expect(within(dialog).getAllByText(/^\d+,\d{2}$|^—$/).length).toBeGreaterThan(0);
  });
});

describe("Метрики и формулы: сброс и удаление", () => {
  it("сброс стандартной метрики спрашивает подтверждение и снимает пометку «Изменена»", async () => {
    await signIn(SUPER_LOGIN);
    const api = currentTestAdminApi();
    const reset = vi.spyOn(api, "resetMetric");
    await api.updateMetric("coverage", { decimals: 2 });
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Покрытие"));
    await user.click(await screen.findByRole("menuitem", { name: t("metrics.reset") }));
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(t("metrics.reset_title", { name: "Покрытие" })),
    ).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: t("metrics.reset") }));
    await waitFor(() => expect(reset).toHaveBeenCalledWith("coverage"));
    await waitFor(() => expect(screen.queryByText(t("metrics.customized"))).toBeNull());
  });

  it("у неизменённой стандартной метрики «Вернуть стандартную» недоступно, удаления нет", async () => {
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Покрытие"));
    expect(await screen.findByRole("menuitem", { name: t("metrics.reset") })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.queryByRole("menuitem", { name: t("metrics.delete") })).toBeNull();
  });

  it("удаление своей метрики — через подтверждение; метрика пропадает", async () => {
    await signIn(SUPER_LOGIN);
    const api = currentTestAdminApi();
    await api.createMetric({
      code: "temp_metric",
      name: { ru: "Временная", uz: "Vaqtinçalik", en: "Temporary" },
      formula: "COUNT(found)",
      format: "number",
      decimals: 0,
      level: "competitor",
    });
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Временная"));
    await user.click(await screen.findByRole("menuitem", { name: t("metrics.delete") }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: t("metrics.delete") }));
    await waitFor(() => expect(screen.queryByText("Временная")).toBeNull());
    await expect(
      api.createMetric({
        code: "temp_metric",
        name: { ru: "Снова", uz: "Yana", en: "Again" },
        formula: "COUNT(found)",
        format: "number",
        decimals: 0,
        level: "competitor",
      }),
    ).rejects.toMatchObject({ code: "METRIC_CODE_TAKEN" });
  });
});

describe("Метрики и формулы: телефон", () => {
  it("редактор открывается шторкой: формула, подсказки и кнопки сохранения доступны", async () => {
    useMobileViewport();
    await signIn(SUPER_LOGIN);
    await currentTestAdminApi().createMetric({
      code: "mobile_metric",
      name: { ru: "Мобильная", uz: "Mobil", en: "Mobile" },
      formula: "COUNT(found)",
      format: "number",
      decimals: 0,
      level: "competitor",
    });
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await actionsButton("Мобильная"));
    await user.click(await screen.findByRole("button", { name: t("settings_common.edit") }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByLabelText(t("metrics.f_formula"))).toHaveValue("COUNT(found)");
    expect(within(sheet).getByRole("tab", { name: t("metrics.hints_fields") })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: t("actions.save") })).toBeInTheDocument();
  });
});
