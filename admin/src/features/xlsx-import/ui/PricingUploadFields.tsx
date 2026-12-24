import { Button, ResponsiveDatePicker, type DateRange } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { FILE_NAMES } from "../model/file-names";
import { useLocale } from "@/shared/i18n";
import type { UploadFields } from "../api/import-adapter";
import { fromIsoDate, toIsoDate } from "../model/iso-date";

interface PricingUploadFieldsProps {
  value: UploadFields;
  onChange: (value: UploadFields) => void;
}

/** Необязательный период объёма продаж для листа «Продажи» (иначе — из заголовка колонки). */
export function PricingUploadFields({ value, onChange }: PricingUploadFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const range: DateRange | undefined = value.salesPeriodFrom
    ? { from: fromIsoDate(value.salesPeriodFrom), to: fromIsoDate(value.salesPeriodTo) }
    : undefined;
  return (
    <div className="flex flex-col gap-2 md:max-w-md">
      <span className="text-label text-text-secondary">{t("sku_pricing.f_period")}</span>
      <ResponsiveDatePicker
        mode="range"
        locale={locale}
        title={t("sku_pricing.f_period")}
        placeholder={t("xlsx_import.pick_period")}
        value={range}
        onChange={(next) =>
          onChange({
            ...value,
            salesPeriodFrom: next?.from ? toIsoDate(next.from) : undefined,
            salesPeriodTo: next?.to ? toIsoDate(next.to) : undefined,
          })
        }
      />
      {range ? (
        <Button
          variant="link"
          className="self-start"
          onClick={() =>
            onChange({ ...value, salesPeriodFrom: undefined, salesPeriodTo: undefined })
          }
        >
          {t("xlsx_import.reset_period")}
        </Button>
      ) : null}
      <span className="text-label text-text-secondary">
        {t("sku_pricing.f_period_hint", FILE_NAMES)}
      </span>
    </div>
  );
}
