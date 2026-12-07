import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { XlsxImportFlow } from "./XlsxImportFlow";

const basketFlow = <XlsxImportFlow kind={{ type: "basket", basketId: KVI_ID }} />;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const file = (name: string, type = XLSX) => new File(["data"], name, { type });

async function upload(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.upload(await screen.findByTestId("xlsx-input"), file(name));
}

describe("Загрузка xlsx: файл", () => {
  it("принимает только .xlsx: csv отклоняется на клиенте, запрос не уходит", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "uploadBasketImport");
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(await screen.findByTestId("xlsx-input"), file("prices.csv", "text/csv"));
    expect(await screen.findByText(t("xlsx_import.problem_not_xlsx"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("слишком большой файл отклоняется до отправки", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "uploadBasketImport");
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    const big = file("big.xlsx");
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await user.upload(await screen.findByTestId("xlsx-input"), big);
    expect(
      await screen.findByText(t("xlsx_import.problem_too_large", { mb: 10 })),
    ).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("отказ сервера IMPORT_FILE_INVALID показывает причину и возвращает к выбору файла", async () => {
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "empty.xlsx");
    expect(await screen.findByText(t("xlsx_import.reason_no_data_rows"))).toBeInTheDocument();
    expect(screen.getByTestId("xlsx-input")).toBeInTheDocument();
  });
});

describe("Загрузка версии корзины: файл с ошибками", () => {
  it("отчёт показывает строку и ячейку по коду замечания; «Применить» недоступно, виден баннер", async () => {
    const apply = vi.spyOn(currentTestAdminApi(), "applyBasketImport");
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "kvi_error.xlsx");
    expect(
      await screen.findByText(/Строка 14, ячейка C14: «Розн цена Korzinka»: должно быть больше 0/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Строка 19, ячейка A19: SAP 119999 нет в справочнике SKU/),
    ).toBeInTheDocument();
    expect(screen.getByText(t("xlsx_import.apply_blocked"))).toBeInTheDocument();
    const button = screen.getByRole("button", { name: t("xlsx_import.apply_basket") });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(apply).not.toHaveBeenCalled();
  });

  it("фильтр «Ошибки» оставляет только строки с ошибками и уходит в запрос отчёта", async () => {
    const get = vi.spyOn(currentTestAdminApi(), "getBasketImport");
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "kvi_error.xlsx");
    await screen.findByText(/Строка 14, ячейка C14/);
    expect(screen.getByText(/Строка 6, ячейка G6: Нет закупочной цены/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("radio", { name: new RegExp(t("xlsx_import.filter_errors")) }),
    );
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        KVI_ID,
        expect.any(String),
        expect.objectContaining({ filter: "errors" }),
      ),
    );
    await waitFor(() => expect(screen.queryByText(/Строка 6, ячейка G6/)).toBeNull());
    expect(screen.getByText(/Строка 19, ячейка A19/)).toBeInTheDocument();
  });

  it("«Отменить» отменяет загрузку и возвращает к выбору файла", async () => {
    const discard = vi.spyOn(currentTestAdminApi(), "discardBasketImport");
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "kvi_error.xlsx");
    await user.click(await screen.findByRole("button", { name: t("xlsx_import.cancel") }));
    await waitFor(() => expect(discard).toHaveBeenCalled());
    expect(await screen.findByTestId("xlsx-input")).toBeInTheDocument();
  });
});

describe("Загрузка версии корзины: чистый файл", () => {
  it("сводка, сравнение с активной версией, предупреждения; применение даёт новую версию и заменённую", async () => {
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "kvi.xlsx");
    expect(await screen.findByText(t("xlsx_import.ready_banner"))).toBeInTheDocument();
    expect(screen.getByText(t("xlsx_import.cmp_title"))).toBeInTheDocument();
    expect(screen.getByText(t("xlsx_import.cmp_base", { version: 3 }))).toBeInTheDocument();
    expect(
      screen.getByText(/взят из заголовка файла «Объём продаж 12.09 - 22.09»/),
    ).toBeInTheDocument();
    const apply = screen.getByRole("button", { name: t("xlsx_import.apply_basket") });
    expect(apply).toBeEnabled();
    await user.click(apply);
    expect(await screen.findByText(t("xlsx_import.applied_title"))).toBeInTheDocument();
    expect(screen.getByText(/Версия 4 стала активной, заменила версию 3/)).toBeInTheDocument();
    const versions = await currentTestAdminApi().listBasketVersions(KVI_ID, 1, 10);
    expect(versions.items.find((item) => item.version === 3)?.status).toBe("superseded");
  });

  it("IMPORT_OUTDATED при применении: объяснение и «Загрузить файл снова», без применения", async () => {
    await renderSettingsScreen(basketFlow);
    const user = userEvent.setup();
    await upload(user, "kvi_outdated.xlsx");
    await user.click(await screen.findByRole("button", { name: t("xlsx_import.apply_basket") }));
    expect(await screen.findByText(t("xlsx_import.restart_IMPORT_OUTDATED"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t("xlsx_import.upload_again") }));
    expect(await screen.findByTestId("xlsx-input")).toBeInTheDocument();
    const versions = await currentTestAdminApi().listBasketVersions(KVI_ID, 1, 10);
    expect(versions.items).toHaveLength(3);
  });
});

describe("Загрузка справочника SKU", () => {
  it("«Скачать шаблон» скачивает xlsx с именем из ответа", async () => {
    const create = vi.fn(() => "blob:template");
    URL.createObjectURL = create;
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const spy = vi.spyOn(currentTestAdminApi(), "downloadSkuImportTemplate");
    await renderSettingsScreen(<XlsxImportFlow kind={{ type: "sku" }} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("xlsx_import.template") }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(spy).toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    click.mockRestore();
  });

  it("файл с ошибками не применяется, чистый — применяется и показывает счётчики", async () => {
    await renderSettingsScreen(<XlsxImportFlow kind={{ type: "sku" }} />);
    const user = userEvent.setup();
    await upload(user, "skus_error.xlsx");
    expect(
      await screen.findByText(/Строка 5, ячейка G5: «Штрихкод EAN»: штрихкод EAN-8 или EAN-13/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t("xlsx_import.apply") })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: t("xlsx_import.cancel") }));

    await upload(user, "skus.xlsx");
    const apply = await screen.findByRole("button", { name: t("xlsx_import.apply") });
    await waitFor(() => expect(apply).toBeEnabled());
    await user.click(apply);
    const done = await screen.findByText(t("xlsx_import.applied_title"));
    expect(
      within(done.closest("div") ?? document.body).getByText(/Справочник обновлён/),
    ).toBeInTheDocument();
  });
});
