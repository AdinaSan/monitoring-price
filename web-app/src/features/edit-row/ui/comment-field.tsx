import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Field, Textarea } from "@pm/ui";
import type { RowEditor } from "../model/use-row-editor";
import { useErrorText } from "./use-error-text";

export interface CommentFieldProps {
  editor: RowEditor;
}

/** Комментарий оператора к строке; сохраняется при уходе из поля. */
export function CommentField({ editor }: CommentFieldProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  return (
    <Controller
      control={editor.form.control}
      name="comment"
      render={({ field, fieldState }) => (
        <Field
          label={t("sku.comment")}
          error={errorText(fieldState.error?.message)}
          disabled={editor.readOnly}
        >
          <Textarea
            rows={2}
            placeholder={t("app.card.optional")}
            value={field.value}
            onChange={field.onChange}
            onBlur={() => {
              field.onBlur();
              editor.flush();
            }}
          />
        </Field>
      )}
    />
  );
}
