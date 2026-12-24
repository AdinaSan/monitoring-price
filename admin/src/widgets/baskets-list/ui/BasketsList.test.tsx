import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { BasketsList } from "./BasketsList";

describe("Список корзин", () => {
  it("строки: частота и день, версия и SKU, конкуренты; архивных нет, фильтр архива уходит в запрос", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "listBaskets");
    await renderSettingsScreen(<BasketsList />);
    expect(await screen.findByText("KVI — ключевые товары")).toBeInTheDocument();
    expect(screen.getByText(/Каждую неделю/)).toBeInTheDocument();
    expect(screen.getByText("v3 · 24 SKU")).toBeInTheDocument();
    expect(screen.queryByText("Старая корзина (архив)")).toBeNull();
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ archive: "active" }));
  });

  it("телефон: карточки-ссылки на страницу корзины", async () => {
    useMobileViewport();
    await renderSettingsScreen(<BasketsList />);
    const link = await screen.findByRole("link", { name: /KVI — ключевые товары/ });
    expect(link.getAttribute("href")).toMatch(/\/settings\/baskets\//);
  });

  it("создание: код проверяется, дубликат кода подсвечивает поле", async () => {
    await renderSettingsScreen(<BasketsList />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("baskets.add") }));
    const dialog = await screen.findByRole("dialog");
    await user.type(await screen.findByLabelText(t("baskets.f_code")), "kvi");
    await user.type(screen.getByLabelText(t("baskets.f_name")), "Тест");
    await user.click(screen.getByRole("button", { name: t("baskets.create_submit") }));
    expect(await screen.findByText(t("baskets.err_code"))).toBeInTheDocument();
    await user.clear(screen.getByLabelText(t("baskets.f_code")));
    await user.type(screen.getByLabelText(t("baskets.f_code")), "KVI");
    await user.click(screen.getByRole("button", { name: t("baskets.create_submit") }));
    expect(await screen.findByText(t("baskets.code_taken"))).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
  });

  it("только просмотр: нет кнопки создания", async () => {
    await renderSettingsScreen(<BasketsList />, READ_ONLY_LOGIN);
    await screen.findByText("KVI — ключевые товары");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: t("baskets.add") })).toBeNull(),
    );
  });
});
