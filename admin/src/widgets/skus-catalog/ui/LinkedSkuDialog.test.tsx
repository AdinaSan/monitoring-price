import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ROUTES, skuPath } from "@/shared/config/routes";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { SkusCatalog } from "./SkusCatalog";

describe("Справочник SKU: ссылка на товар", () => {
  it("открывает карточку товара из адреса; закрытие убирает параметр", async () => {
    await signIn("r.saidov");
    const [sku] = (await currentTestAdminApi().listSkus({ q: "Сахар-песок" })).items;
    if (!sku) throw new Error("нет товара в справочнике мока");
    const { router } = renderPage(<SkusCatalog />, skuPath(sku.id));
    expect(await screen.findByRole("dialog", { name: t("catalog.edit_title") })).toHaveTextContent(
      sku.code,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: t("actions.cancel") }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.state.location.pathname).toBe(ROUTES.settingsSkus);
    expect(router.state.location.search).not.toContain(sku.id);
  });
});
