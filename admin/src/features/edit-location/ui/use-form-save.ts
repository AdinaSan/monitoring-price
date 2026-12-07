import { toast } from "@pm/ui";
import { useState } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { mapFormError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface Options<F extends string> {
  fields: readonly F[];
  /** Ключ словаря тоста успеха. */
  savedKey: "locations.saved";
  /** Ошибка поля по `VALIDATION_FAILED`: `locations.invalid_<поле>`. */
  byCode?: Readonly<Partial<Record<string, { field: F; message: string }>>>;
}

/**
 * Общая часть форм справочника мест: выполняет сохранение, показывает тост и закрывает окно,
 * а ошибки сервера раскладывает по полям формы (`mapFormError`) или в общую плашку.
 */
export function useFormSave<V extends FieldValues, F extends string & Path<V>>(
  options: Options<F>,
  setError: UseFormSetError<V>,
  onDone: () => void,
) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [rootError, setRootError] = useState<string | null>(null);

  const isField = (value: string): value is F => options.fields.some((field) => field === value);

  const save = async (run: () => Promise<unknown>) => {
    setRootError(null);
    try {
      await run();
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField,
        invalid: () => t("locations.invalid_field"),
        byCode: options.byCode,
      });
      for (const field of options.fields) {
        const message = mapped.fields[field];
        if (message) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
      return;
    }
    toast.success(t(options.savedKey));
    onDone();
  };

  return { save, rootError };
}
