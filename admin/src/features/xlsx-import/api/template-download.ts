import { adminApi, type DownloadedFile } from "@/shared/api";
import type { ImportType } from "../model/template-columns";

/** Скачивание xlsx-шаблона по виду загрузки: у каждого вида свой эндпоинт шаблона. */
const DOWNLOADS: Readonly<Record<ImportType, () => Promise<DownloadedFile>>> = {
  sku: () => adminApi.downloadSkuImportTemplate(),
  basket: () => adminApi.downloadBasketImportTemplate(),
  competitor: () => adminApi.downloadCompetitorsImportTemplate(),
  history: () => adminApi.downloadHistoryImportTemplate(),
  pricing: () => adminApi.downloadSkuPricingTemplate(),
};

export function downloadTemplate(type: ImportType): Promise<DownloadedFile> {
  return DOWNLOADS[type]();
}
