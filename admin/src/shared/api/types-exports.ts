import type { components } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Экспорт» (`Admin · Exports`): типы — из сгенерированной схемы. */
export type ExportJob = Schemas["ExportJob"];
export type CreateExportRequest = Schemas["CreateExportRequest"];
export type ExportPreview = Schemas["ExportPreview"];
export interface ExportPreviewQuery {
  wave_id: string;
  region_id?: string;
}
export type ExportStatus = ExportJob["status"];
export type PhotoLinkMode = ExportJob["photo_link_mode"];

export const PHOTO_LINK_MODES = [
  "admin_only",
  "temporary",
] as const satisfies readonly PhotoLinkMode[];
/** Статусы, пока выгрузка собирается: история перечитывается. */
export const EXPORT_PENDING: readonly ExportStatus[] = ["queued", "running"];
