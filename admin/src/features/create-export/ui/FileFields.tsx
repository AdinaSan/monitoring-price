import { ChoiceCheckbox, ChoiceGroup, ChoiceList } from "@pm/ui";
import { useId } from "react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { PHOTO_LINK_MODES } from "@/shared/api";
import type { ExportFormValues } from "../model/export-schema";

interface FileFieldsProps {
  control: Control<ExportFormValues>;
  /** Сколько дней живёт временная ссылка; `undefined` — ещё не известно. */
  linkTtlDays: number | undefined;
}

const LIST_CLASS = "rounded-card border border-border px-4";
const SHEETS = [
  { name: "include_details", key: "sheet_details" },
  { name: "include_summary", key: "sheet_summary" },
] as const;

/** «Что в файле»: дополнительные листы и как открываются фото. */
export function FileFields({ control, linkTtlDays }: FileFieldsProps) {
  const { t } = useTranslation();
  const photosId = useId();
  return (
    <>
      <p className="text-body text-text-secondary">{t("export_screen.sheets_hint")}</p>
      <ChoiceList aria-label={t("export_screen.step_file")} className={LIST_CLASS}>
        {SHEETS.map((sheet) => (
          <Controller
            key={sheet.name}
            control={control}
            name={sheet.name}
            render={({ field }) => (
              <ChoiceCheckbox
                label={t(`export_screen.${sheet.key}`)}
                meta={t(`export_screen.${sheet.key}_hint`)}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
        ))}
      </ChoiceList>
      <h3 id={photosId} className="text-body-strong">
        {t("export_screen.photo_links")}
      </h3>
      <Controller
        control={control}
        name="photo_link_mode"
        render={({ field }) => (
          <ChoiceGroup
            aria-labelledby={photosId}
            className={LIST_CLASS}
            options={PHOTO_LINK_MODES.map((mode) => ({
              value: mode,
              label: t(`export_screen.photo_${mode}`),
              meta:
                mode === "temporary" && linkTtlDays !== undefined
                  ? t("export_screen.photo_temporary_ttl", { count: linkTtlDays })
                  : t(`export_screen.photo_${mode}_hint`),
            }))}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
    </>
  );
}
