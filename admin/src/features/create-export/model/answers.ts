import type { TFunction } from "i18next";
import type { ExportFormValues } from "./export-schema";

const SEPARATOR = " · ";

/** «Только утверждённые · Все доступные регионы». */
export function pricesAnswer(
  values: Pick<ExportFormValues, "scope">,
  regionLabel: string | null,
  t: TFunction,
): string {
  return [
    t(`export_screen.scope_${values.scope}`),
    regionLabel ?? t("export_screen.all_regions"),
  ].join(SEPARATOR);
}

/** «Цены, Детали, Сводка · фото — через вход в админку». */
export function fileAnswer(
  values: Pick<ExportFormValues, "include_details" | "include_summary" | "photo_link_mode">,
  t: TFunction,
): string {
  const sheets = [
    t("export_screen.sheets_main"),
    values.include_details ? t("export_screen.sheet_details") : null,
    values.include_summary ? t("export_screen.sheet_summary") : null,
  ].filter((sheet) => sheet !== null);
  return [sheets.join(", "), t(`export_screen.photo_answer_${values.photo_link_mode}`)].join(
    SEPARATOR,
  );
}
