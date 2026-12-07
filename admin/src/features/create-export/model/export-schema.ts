import type { TFunction } from "i18next";
import { z } from "zod";
import { PHOTO_LINK_MODES, type CreateExportRequest } from "@/shared/api";

/** Значение выбора региона «все доступные» — `region_ids` не передаётся. */
export const ALL_REGIONS = "all";

export const EXPORT_SCOPES = ["approved", "draft"] as const;
export type ExportScope = (typeof EXPORT_SCOPES)[number];

export function exportSchema(t: TFunction) {
  return z.object({
    wave_id: z.string().min(1, t("export_screen.err_wave")),
    region: z.string(),
    scope: z.enum(EXPORT_SCOPES),
    include_details: z.boolean(),
    include_summary: z.boolean(),
    photo_link_mode: z.enum(PHOTO_LINK_MODES),
  });
}

export type ExportFormValues = z.infer<ReturnType<typeof exportSchema>>;

export const EMPTY_EXPORT: ExportFormValues = {
  wave_id: "",
  region: ALL_REGIONS,
  scope: "approved",
  include_details: true,
  include_summary: true,
  photo_link_mode: "admin_only",
};

export function exportToRequest(values: ExportFormValues): CreateExportRequest {
  return {
    wave_id: values.wave_id,
    ...(values.region === ALL_REGIONS ? {} : { region_ids: [values.region] }),
    draft: values.scope === "draft",
    include_details: values.include_details,
    include_summary: values.include_summary,
    photo_link_mode: values.photo_link_mode,
  };
}
