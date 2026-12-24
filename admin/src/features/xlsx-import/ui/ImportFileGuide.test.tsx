import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { describeError } from "@/shared/api";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { FILE_NAMES } from "../model/file-names";
import { templateColumns, type ImportType } from "../model/template-columns";
import { ImportFileGuide } from "./ImportFileGuide";

const CASES = [
  { type: "sku", method: "downloadSkuImportTemplate", file: "sku-import-template.xlsx" },
  { type: "basket", method: "downloadBasketImportTemplate", file: "basket-version-template.xlsx" },
  {
    type: "competitor",
    method: "downloadCompetitorsImportTemplate",
    file: "competitors-template.xlsx",
  },
  { type: "history", method: "downloadHistoryImportTemplate", file: "history-wave-template.xlsx" },
] as const satisfies readonly { type: ImportType; method: string; file: string }[];

/** Перехват скачивания: ссылка `<a download>` не кликается по-настоящему, имя файла — из её атрибута. */
function catchDownload() {
  URL.createObjectURL = vi.fn(() => "blob:template");
  URL.revokeObjectURL = vi.fn();
  const names: string[] = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { names, click };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("«Цены и продажи»: колонки по листам", () => {
  it("два списка — «Цены» и «Продажи», шаблон своего вида", async () => {
    const { names } = catchDownload();
    await renderSettingsScreen(<ImportFileGuide type="pricing" />);
    const guide = await screen.findByTestId("import-file-guide");
    const count = (name: string) =>
      within(
        within(guide).getByRole("list", { name: t("sku_pricing.sheet", { name }) }),
      ).getAllByRole("listitem").length;
    expect(count(FILE_NAMES.prices_sheet)).toBe(5);
    expect(count(FILE_NAMES.sales_sheet)).toBe(3);
    await userEvent
      .setup()
      .click(within(guide).getByRole("button", { name: t("xlsx_import.template") }));
    await waitFor(() => expect(names).toEqual(["prices-and-sales-template.xlsx"]));
  });
});

describe("«Какой файл нужен»: колонки и шаблон каждого вида загрузки", () => {
  it.each(CASES)("$type: колонки с пометкой обязательных и скачивание шаблона", async (item) => {
    const { names, click } = catchDownload();
    const spy = vi.spyOn(currentTestAdminApi(), item.method);
    await renderSettingsScreen(<ImportFileGuide type={item.type} />);
    const guide = await screen.findByTestId("import-file-guide");
    expect(
      within(guide).getByRole("heading", { name: t("xlsx_import.guide_title") }),
    ).toBeVisible();
    const list = within(guide).getByRole("list", { name: t("xlsx_import.guide_columns") });
    const columns = templateColumns(item.type);
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(columns.length);
    columns.forEach((column, index) => {
      const row = rows[index];
      expect(row).toHaveTextContent(t("xlsx_import.guide_header", { header: column.header }));
      expect(row?.textContent.includes(t("xlsx_import.guide_required_sr"))).toBe(column.required);
    });

    await userEvent
      .setup()
      .click(within(guide).getByRole("button", { name: t("xlsx_import.template") }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(names).toEqual([item.file]);
  });

  it("история: в пояснении — блок конкурента с «Розн цена» под названием сети", async () => {
    await renderSettingsScreen(<ImportFileGuide type="history" />);
    expect(await screen.findByText(/строкой ниже «Розн цена»/)).toBeInTheDocument();
  });

  it("ошибка скачивания — сообщение об ошибке, файл не сохраняется", async () => {
    const { click } = catchDownload();
    const error = new Error("network");
    vi.spyOn(currentTestAdminApi(), "downloadBasketImportTemplate").mockRejectedValue(error);
    await renderSettingsScreen(<ImportFileGuide type="basket" />);
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: t("xlsx_import.template") }));
    expect(await screen.findByText(describeError(error, "ru"))).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });
});
