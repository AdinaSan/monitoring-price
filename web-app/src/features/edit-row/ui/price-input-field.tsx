import type { ReactNode } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Field, Input } from "@pm/ui";
import { useLocale } from "@/shared/i18n/use-locale";
import { digitsOnly, formatDigits } from "../model/price-input";
import type { RowFormValues } from "../model/row-form-schema";
import type { RowEditor } from "../model/use-row-editor";
import { useErrorText } from "./use-error-text";

type PriceName = "shelfPrice" | "regularPrice" | "bazaarMin" | "bazaarMax" | "cardPrice";

export interface PriceInputFieldProps {
  editor: RowEditor;
  name: PriceName & keyof RowFormValues;
  label: string;
  /** Строка под полем (отклонение от прошлой, пересчёт на фасовку). */
  below?: ReactNode;
}

/**
 * Поле цены в сумах: цифровая клавиатура, пробелы между разрядами, сохранение при уходе из поля.
 * Цена без выбранного наличия означает «Есть».
 */
export function PriceInputField({ editor, name, label, below }: PriceInputFieldProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const errorText = useErrorText();
  const { form } = editor;
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <div className="flex flex-col gap-1">
          <Field
            label={label}
            suffix={t("app.card.currency")}
            error={errorText(fieldState.error?.message)}
            disabled={editor.readOnly}
          >
            <Input
              size="price"
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              value={formatDigits(field.value, locale)}
              onChange={(event) => {
                field.onChange(digitsOnly(event.target.value));
                if (form.getValues("availability") === "unset") {
                  form.setValue("availability", "in", { shouldValidate: false });
                }
              }}
              onBlur={() => {
                field.onBlur();
                editor.flush();
              }}
            />
          </Field>
          {below}
        </div>
      )}
    />
  );
}
