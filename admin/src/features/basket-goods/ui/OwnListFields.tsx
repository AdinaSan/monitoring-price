import { Segment } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ImportDropZone } from "@/features/xlsx-import";
import { describeError, SKU_CODES_COLUMN } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { addSkus, type ChosenSku } from "../model/goods";
import { useSkuFile } from "../model/use-sku-file";
import { SkuFileResult } from "./SkuFileResult";
import { SkuPicker } from "./SkuPicker";

interface OwnListFieldsProps {
  value: readonly ChosenSku[];
  onChange: (value: readonly ChosenSku[]) => void;
}

type Mode = "list" | "file";

/** Свой список: выбор из справочника или файл с кодами, который пополняет тот же список. */
export function OwnListFields({ value, onChange }: OwnListFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [mode, setMode] = useState<Mode>("list");
  const file = useSkuFile();

  const read = (picked: File) =>
    file.mutate(picked, {
      onSuccess: ({ skus }) => {
        onChange(addSkus(value, skus));
        setMode("list");
      },
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-body-strong">{t("basket_wizard.goods_label")}</h3>
        <Segment<Mode>
          aria-label={t("basket_wizard.mode_label")}
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "list", label: t("basket_wizard.mode_list") },
            { value: "file", label: t("basket_wizard.mode_file") },
          ]}
        />
      </div>
      {mode === "file" ? (
        <>
          <p className="text-body text-text-secondary">
            {t("basket_wizard.file_hint", { column: SKU_CODES_COLUMN })}
          </p>
          <ImportDropZone
            onFile={read}
            disabled={file.isPending}
            error={file.error ? describeError(file.error, locale) : null}
          />
        </>
      ) : (
        <>
          {file.data ? <SkuFileResult result={file.data.result} /> : null}
          <SkuPicker value={value} onChange={onChange} />
        </>
      )}
    </div>
  );
}
