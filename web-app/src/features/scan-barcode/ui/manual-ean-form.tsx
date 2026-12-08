import { zodResolver } from "@hookform/resolvers/zod";
import type { RefObject } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button, Field, Input } from "@pm/ui";
import { parseManualEan } from "@/shared/lib/barcode";
import {
  isManualEanError,
  manualEanSchema,
  type ManualEanValues,
} from "../model/manual-ean-schema";

export interface ManualEanFormProps {
  /** Штрихкод в канонической форме (EAN-8 / EAN-13). */
  onSubmit: (ean: string) => void;
  busy: boolean;
  /** Ошибка от сервера для поля (422 по штрихкоду). */
  serverError?: string | null;
  /** Чтобы «Ввести вручную» из результата скана поставило фокус в поле. */
  inputRef?: RefObject<HTMLInputElement | null>;
}

/** «Штрихкод вручную» и «Найти» (макет Scanner): когда код не читается или камеры нет. */
export function ManualEanForm({ onSubmit, busy, serverError, inputRef }: ManualEanFormProps) {
  const { t } = useTranslation();
  const form = useForm<ManualEanValues>({
    resolver: zodResolver(manualEanSchema),
    defaultValues: { ean: "" },
  });

  const submit = form.handleSubmit(({ ean }) => {
    const canonical = parseManualEan(ean);
    if (canonical) onSubmit(canonical);
  });

  return (
    <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
      <Controller
        control={form.control}
        name="ean"
        render={({ field, fieldState }) => {
          const key = fieldState.error?.message;
          const error = isManualEanError(key) ? t(`app.scan.${key}`) : (serverError ?? undefined);
          return (
            <Field label={t("app.scan.manual_label")} error={error}>
              <Input
                ref={inputRef}
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="search"
                className="tnum"
                placeholder={t("app.scan.manual_placeholder")}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          );
        }}
      />
      <Button type="submit" block loading={busy}>
        {t("app.scan.find")}
      </Button>
    </form>
  );
}
