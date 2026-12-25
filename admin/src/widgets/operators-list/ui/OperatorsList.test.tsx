import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockError } from "@/shared/api/mock/errors";
import { i18n } from "@/shared/i18n";
import {
  renderOperators,
  restrictToViewOnly,
  spyOnOperatorList,
  TASHKENT_ID,
} from "@/test/operators";
import { signIn } from "@/test/sign-in";
import { useMobileViewport } from "@/test/viewport";

const AZIZ = "Азиз Каримов";
const SHAHZOD = "Шахзод Рахимов";
const ARCHIVED = "Жасур Эргашев";

describe("OperatorsList: список и фильтры", () => {
  it("таблица: у подключённого — что он делает сейчас, у остальных — тег доступа; запрос — вкладка «Активные»", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    renderOperators();
    const row = (await screen.findByText(AZIZ)).closest("tr");
    expect(row).toHaveTextContent(i18n.t("operators.status_offline"));
    expect(row).not.toHaveTextContent(i18n.t("operator_access.linked"));
    expect(screen.getByText(SHAHZOD).closest("tr")).toHaveTextContent(
      i18n.t("operator_access.awaiting_activation"),
    );
    expect(screen.queryByRole("columnheader", { name: "Язык" })).toBeNull();
    expect(screen.queryByText(ARCHIVED)).toBeNull();
    expect(list).toHaveBeenCalledWith({ page: 1, page_size: 20, status: "invited,active" });
  });

  it("вкладки меняют статус запроса: «Не активировали» → invited, «Архив» → disabled", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    await user.click(screen.getByRole("radio", { name: i18n.t("operators.tab_awaiting") }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ status: "invited" })),
    );
    expect(await screen.findByText(SHAHZOD)).toBeInTheDocument();
    expect(screen.queryByText(AZIZ)).toBeNull();

    await user.click(screen.getByRole("radio", { name: i18n.t("operators.tab_archive") }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ status: "disabled" })),
    );
    expect(await screen.findByText(ARCHIVED)).toBeInTheDocument();
  });

  it("поиск уходит на сервер с задержкой; регион из шапки — в region_id", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ region_id: TASHKENT_ID }));
    await user.type(screen.getByLabelText(i18n.t("operators.search_label")), "каримов");
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: "каримов", page: 1 })),
    );
    expect(
      list.mock.calls.filter(([query]) => query.q !== undefined && query.q !== "каримов"),
    ).toHaveLength(0);
  });

  it("постраничный вывод: вторая страница открывается кнопкой «Вперёд»", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    await user.click(await screen.findByRole("button", { name: i18n.t("list.next") }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })),
    );
  });

  it("поиск без совпадений — пустое состояние со сбросом фильтров", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(i18n.t("operators.search_label")), "нет-такого");
    expect(await screen.findByText(i18n.t("operators.empty_filtered_title"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: i18n.t("operators.reset_filters") }));
    expect(await screen.findByText(AZIZ)).toBeInTheDocument();
  });

  it("ошибка загрузки — блок с кнопкой «Повторить»", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    list.mockRejectedValueOnce(
      mockError(500, "INTERNAL_ERROR", {
        ru: "Сбой сервера.",
        uz: "Server xatosi.",
        en: "Server error.",
      }),
    );
    renderOperators();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: i18n.t("session.retry") }));
    expect(await screen.findByText(AZIZ)).toBeInTheDocument();
  });

  it("телефон: вместо таблицы карточки", async () => {
    useMobileViewport();
    await signIn("r.saidov");
    renderOperators();
    const card = (await screen.findByText(AZIZ)).closest("li");
    expect(card).not.toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(card).toHaveTextContent(i18n.t("operators.status_offline"));
  });

  it("«Доступ» спрятан в «Фильтры»; выбранное видно меткой и снимается одним нажатием", async () => {
    await signIn("r.saidov");
    const list = spyOnOperatorList();
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    expect(screen.queryByRole("combobox", { name: /Доступ/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: i18n.t("filters.open") }));
    await user.click(
      screen.getByRole("combobox", { name: new RegExp(i18n.t("operators.filter_access")) }),
    );
    await user.click(
      await screen.findByRole("option", { name: i18n.t("operator_access.awaiting_activation") }),
    );
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ access: "awaiting_activation" }),
      ),
    );
    expect(await screen.findByText(SHAHZOD)).toBeInTheDocument();
    const chips = screen.getByRole("list", { name: i18n.t("filters.active") });
    await user.click(within(chips).getByRole("button"));
    await waitFor(() => expect(list.mock.lastCall?.[0]).not.toHaveProperty("access"));
  });

  it("тому, кто ещё не подключился, новую ссылку выдают прямо из строки", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    const row = (await screen.findByText(SHAHZOD)).closest("tr");
    if (!row) throw new Error("нет строки оператора");
    await user.click(within(row).getByRole("button", { name: i18n.t("operators.action_reissue") }));
    expect(await screen.findByRole("alertdialog")).toBeVisible();
    const aziz = screen.getByText(AZIZ).closest("tr");
    if (!aziz) throw new Error("нет строки оператора");
    expect(
      within(aziz).queryByRole("button", { name: i18n.t("operators.action_reissue") }),
    ).toBeNull();
  });
});

describe("OperatorsList: права", () => {
  it("только operators.view: нет «Добавить оператора», в меню строки только доступ и журнал", async () => {
    await signIn("r.saidov");
    restrictToViewOnly();
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    expect(screen.queryByRole("button", { name: i18n.t("operators.add") })).toBeNull();
    await user.click(
      screen.getByRole("button", { name: `${i18n.t("operators.actions")}: ${AZIZ}` }),
    );
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(1);
    expect(
      within(menu).getByRole("menuitem", { name: i18n.t("operators.action_open") }),
    ).toBeVisible();
  });
});
