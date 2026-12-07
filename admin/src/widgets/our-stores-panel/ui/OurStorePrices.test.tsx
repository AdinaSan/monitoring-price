import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { signIn } from "@/test/sign-in";
import { READ_ONLY_LOGIN, renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { OurStorePrices } from "./OurStorePrices";

async function firstStoreId(): Promise<string> {
  await signIn(SUPER_LOGIN);
  const store = (await currentTestAdminApi().listOurStores({ q: "K097" })).items[0];
  if (!store) throw new Error("нет K097 в моке");
  return store.id;
}

const priceInput = (row: HTMLElement) =>
  within(row).getByLabelText(new RegExp(t("locations.f_price")));
const regularInput = (row: HTMLElement) =>
  within(row).getByLabelText(new RegExp(t("locations.f_regular_price")));

describe("Цены нашего магазина: массовое сохранение", () => {
  it("регулярная цена ниже цены полки и дробная цена не отправляются; после исправления — один PUT на все правки", async () => {
    const id = await firstStoreId();
    const upsert = vi.spyOn(currentTestAdminApi(), "upsertOurStorePrices");
    await renderSettingsScreen(<OurStorePrices ourStoreId={id} canManage />);
    const user = userEvent.setup();
    const rows = await screen.findAllByRole("listitem");
    const [first, second] = rows;
    if (!first || !second) throw new Error("ожидались строки цен");

    await user.clear(priceInput(first));
    await user.type(priceInput(first), "15000");
    await user.clear(regularInput(first));
    await user.type(regularInput(first), "14000");
    await user.clear(priceInput(second));
    await user.type(priceInput(second), "12,5");
    await user.click(
      screen.getByRole("button", { name: t("locations.prices_save", { count: 2 }) }),
    );

    expect(await within(first).findByText(t("locations.err_regular_below"))).toBeInTheDocument();
    expect(within(second).getByText(t("locations.err_price_int"))).toBeInTheDocument();
    expect(upsert).not.toHaveBeenCalled();

    await user.clear(regularInput(first));
    await user.type(regularInput(first), "16000");
    await user.clear(priceInput(second));
    await user.type(priceInput(second), "12000");
    await user.click(
      screen.getByRole("button", { name: t("locations.prices_save", { count: 2 }) }),
    );

    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    const items = upsert.mock.calls[0]?.[1];
    expect(items).toHaveLength(2);
    expect(items?.[0]).toMatchObject({ price: 15000, regular_price: 16000 });
    expect(items?.[1]).toMatchObject({ price: 12000 });
  });

  it("без права записи поля заблокированы и кнопки сохранения нет", async () => {
    const id = await firstStoreId();
    await renderSettingsScreen(
      <OurStorePrices ourStoreId={id} canManage={false} />,
      READ_ONLY_LOGIN,
    );
    const row = (await screen.findByText("Молоко 3,2% 1 л")).closest("li");
    if (!row) throw new Error("ожидалась строка цен");
    for (const input of within(row).getAllByRole("textbox")) expect(input).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Сохранить цены/ })).toBeNull();
  });
});
