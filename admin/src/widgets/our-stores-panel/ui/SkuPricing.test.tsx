import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ROUTES } from "@/shared/config/routes";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { OurStoresPanel } from "./OurStoresPanel";

async function openStore(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: /^K097/ }));
  return screen.findByRole("dialog");
}

describe("«Цены и продажи» в наших магазинах", () => {
  it("даты обновления, нехватка у наборов и ссылка на загрузку", async () => {
    await renderSettingsScreen(<OurStoresPanel />);
    const block = await screen.findByRole("region", { name: t("sku_pricing.title") });
    expect(await within(block).findByText(/^Цены обновлены/)).toBeVisible();
    expect(within(block).getByText(/^Продажи обновлены/)).toBeVisible();
    expect(
      within(block).getByText(new RegExp(t("sku_pricing.missing_price", { count: 3 }))),
    ).toBeVisible();
    expect(within(block).getByRole("link", { name: t("sku_pricing.upload") })).toHaveAttribute(
      "href",
      ROUTES.settingsSkuPricingImport,
    );
  });

  it("ничего не загружено — так и сказано, без предупреждений", async () => {
    vi.spyOn(currentTestAdminApi(), "getSkuPricingStatus").mockResolvedValue({
      prices_updated_at: null,
      prices_count: 0,
      sales_updated_at: null,
      sales_count: 0,
      skus_with_set_count: 0,
      without_price_count: 0,
      without_sales_count: 0,
    });
    await renderSettingsScreen(<OurStoresPanel />);
    expect(await screen.findByText(new RegExp(t("sku_pricing.prices_never")))).toBeVisible();
    expect(screen.getByText(t("sku_pricing.sales_never"))).toBeVisible();
  });

  it("цена SKU без цены: проверка обычной цены, сохранение, позиция уходит из «Без цены»", async () => {
    const save = vi.spyOn(currentTestAdminApi(), "saveSkuStorePrice");
    await renderSettingsScreen(<OurStoresPanel />);
    const user = userEvent.setup();
    const sheet = await openStore(user);
    const prices = await within(sheet).findByRole("region", {
      name: t("sku_pricing.shared_title"),
    });
    await user.click(
      within(prices).getByRole("radio", { name: t("locations.prices_tab_missing") }),
    );
    const name = "Гречка ядрица 800 г";
    await user.click(
      await within(prices).findByRole("button", {
        name: `${t("sku_pricing.set_price")}: ${name}`,
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: t("sku_pricing.set_price") });
    await user.type(within(dialog).getByLabelText(new RegExp(t("locations.f_price"))), "12 000");
    const regular = within(dialog).getByLabelText(new RegExp(t("sku_pricing.f_regular")));
    await user.type(regular, "11000");
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    expect(await within(dialog).findByText(t("locations.err_regular_below"))).toBeVisible();
    expect(save).not.toHaveBeenCalled();
    await user.clear(regular);
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[2]).toEqual({
      price: 12_000,
      regular_price: null,
      promo_until: null,
    });
    await waitFor(() => expect(within(prices).queryByText(name)).toBeNull());
  });

  it("без settings.manage нет загрузки и общих цен", async () => {
    await renderSettingsScreen(<OurStoresPanel />, READ_ONLY_LOGIN);
    await screen.findAllByRole("button", { name: /^K\d+/ });
    expect(screen.queryByRole("link", { name: t("sku_pricing.upload") })).toBeNull();
  });
});
