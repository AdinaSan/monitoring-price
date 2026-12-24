import type { DownloadedFile } from "../types-baskets";

/** Содержимое «шаблона» мока: настоящий xlsx собирает бэкенд, здесь важно только скачивание файла. */
const MOCK_TEMPLATE_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const MOCK_TEMPLATE_NAME = "sku-import-template.xlsx";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Имена шаблонов — как в `Content-Disposition` бэкенда. */
export const MOCK_TEMPLATE_NAMES = {
  sku: MOCK_TEMPLATE_NAME,
  basket: "basket-version-template.xlsx",
  competitor: "competitors-template.xlsx",
  history: "history-wave-template.xlsx",
  pricing: "prices-and-sales-template.xlsx",
} as const;

/** «Скачанный» шаблон мока: сигнатура zip и имя файла. */
export function mockTemplateFile(name: string): DownloadedFile {
  return { blob: new Blob([MOCK_TEMPLATE_BYTES], { type: XLSX_MIME }), fileName: name };
}
