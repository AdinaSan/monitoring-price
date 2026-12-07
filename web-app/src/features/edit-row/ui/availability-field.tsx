import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Segment, type SegmentOption } from "@pm/ui";
import type { RowEditor } from "../model/use-row-editor";
import type { RowFormValues } from "../model/row-form-schema";
import { useErrorText } from "./use-error-text";

type Choice = RowFormValues["availability"];

export interface AvailabilityFieldProps {
  editor: RowEditor;
}

/** «Наличие»: Есть / Нет в наличии / Аналог. «Нет в наличии» сохраняется сразу — цены не нужны. */
export function AvailabilityField({ editor }: AvailabilityFieldProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const options: SegmentOption<Choice>[] = [
    { value: "in", label: t("sku.instock") },
    { value: "oos", label: t("sku.oos") },
    { value: "analog", label: t("sku.analog") },
  ];
  return (
    <Controller
      control={editor.form.control}
      name="availability"
      render={({ field, fieldState }) => (
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("sku.availability")}</span>
          <Segment
            layout="block"
            aria-label={t("sku.availability")}
            options={options}
            value={field.value}
            disabled={editor.readOnly}
            onValueChange={(next) => {
              field.onChange(next);
              if (next === "oos") editor.flush();
            }}
          />
          {fieldState.error ? (
            <p role="alert" className="text-label text-brand-red">
              {errorText(fieldState.error.message)}
            </p>
          ) : null}
        </div>
      )}
    />
  );
}
