import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { SkusCatalog } from "./SkusCatalog";

const FIRST_SKU = "Вода питьевая негазированная 1,5 л";
/** В моке состоит в KVI и TOP. */
const TWO_SETS_SKU = "Молоко 3,2% 1 л";

async function rowOf(name: string): Promise<HTMLElement> {
  const row = (await screen.findByText(name)).closest("tr");
  if (!row) throw new Error(`нет строки «${name}»`);
  return row;
}

describe("Наборы в справочнике SKU", () => {
  it("колонка «Набор» показывает все наборы товара, сводка — счётчики каждого набора", async () => {
    await renderSettingsScreen(<SkusCatalog />);
    expect(await screen.findByRole("columnheader", { name: t("sku_sets.label") })).toBeVisible();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(t("catalog.search_label")), "Молоко");
    const row = await rowOf(TWO_SETS_SKU);
    const tags = within(row).getByRole("list", { name: t("sku_sets.label") });
    expect(within(tags).getAllByRole("listitem")).toHaveLength(2);

    const kvi = within(screen.getByRole("list", { name: t("sku_sets.summary") })).getByRole(
      "button",
      { name: new RegExp(`^${t("sku_sets.name_kvi")}`) },
    );
    expect(kvi).toHaveTextContent(t("sku_sets.skus", { count: 12 }));
    expect(kvi).toHaveTextContent(t("sku_sets.without_price", { count: 1 }));
    expect(kvi).toHaveTextContent(t("sku_sets.without_sales", { count: 1 }));
  });

  it("нажатие на набор и фильтр «Набор» уходят в GET /admin/skus", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "listSkus");
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await screen.findByText(FIRST_SKU);
    const top = await screen.findByRole("button", {
      name: new RegExp(`^${t("sku_sets.name_top")}`),
    });
    await user.click(top);
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ set: "top" })),
    );
    await user.click(top);
    await waitFor(() => expect(spy.mock.calls.at(-1)?.[0]).not.toHaveProperty("set"));
  });

  it("карточка SKU: наборы меняются и сохраняются, продажи и закуп — только для чтения", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateSku");
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(t("catalog.search_label")), "Молоко");
    const row = await rowOf(TWO_SETS_SKU);
    await user.click(within(row).getByRole("button", { name: /Действия/ }));
    await user.click(await screen.findByRole("menuitem", { name: t("settings_common.edit") }));
    const dialog = await screen.findByRole("dialog");
    const sales = await within(dialog).findByRole("region", { name: t("sku_pricing.sales_title") });
    expect(await within(sales).findByText(t("sku_pricing.purchase_price"))).toBeVisible();
    expect(within(sales).getByText(/^Обновлено/)).toBeVisible();
    expect(within(sales).queryByRole("textbox")).toBeNull();

    await user.click(within(dialog).getByRole("combobox", { name: /Наборы/ }));
    await user.click(await screen.findByRole("option", { name: t("sku_sets.name_top") }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0]?.[1]).toMatchObject({ sets: ["kvi"] });
  });
});
