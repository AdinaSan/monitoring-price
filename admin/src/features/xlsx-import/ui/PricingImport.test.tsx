import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { XlsxImportFlow } from "./XlsxImportFlow";

const xlsx = (name: string) => new File(["x"], name, { type: "application/octet-stream" });

async function uploadPricing(name: string) {
  const { container } = await renderSettingsScreen(<XlsxImportFlow kind={{ type: "pricing" }} />);
  await screen.findByTestId("import-file-guide");
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("нет поля файла");
  const user = userEvent.setup();
  await user.upload(input, xlsx(name));
  return user;
}

describe("Загрузка «Цены и продажи»", () => {
  it("отчёт по листам → применение → итог по ценам и продажам", async () => {
    const user = await uploadPricing("prices.xlsx");
    const info = await screen.findByRole("region", { name: t("sku_pricing.sheets_title") });
    expect(within(info).getAllByRole("listitem")).toHaveLength(2);
    expect(within(info).getByText(t("sku_pricing.nothing_deleted"))).toBeVisible();
    await user.click(screen.getByRole("button", { name: t("xlsx_import.apply") }));
    expect(await screen.findByText(t("xlsx_import.applied_title"))).toBeVisible();
    expect(screen.getByText(/^Цены: новых/)).toHaveTextContent(/Продажи: новых/);
    const status = await currentTestAdminApi().getSkuPricingStatus();
    expect(status.prices_updated_at).toBe("2026-12-06T09:00:00.000Z");
  });

  it("неизвестные магазин и товар — списком; применить нельзя", async () => {
    await uploadPricing("prices-error.xlsx");
    const info = await screen.findByRole("region", { name: t("sku_pricing.sheets_title") });
    expect(within(info).getByText("K999")).toBeVisible();
    expect(within(info).getByText("119999")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: t("xlsx_import.apply") })).toBeDisabled(),
    );
  });
});

describe("Загрузка справочника SKU", () => {
  it("до применения видно, как изменится каждый набор", async () => {
    const { container } = await renderSettingsScreen(<XlsxImportFlow kind={{ type: "sku" }} />);
    await screen.findByTestId("import-file-guide");
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("нет поля файла");
    await userEvent.setup().upload(input, xlsx("skus.xlsx"));
    const changes = await screen.findByRole("region", { name: t("sku_sets.changes_title") });
    expect(
      within(changes).getByText(t("sku_sets.change", { added: 5, removed: 3, kept: 27 })),
    ).toBeVisible();
  });
});
