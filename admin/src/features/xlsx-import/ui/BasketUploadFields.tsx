import { Button, ResponsiveDatePicker, type DateRange } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import type { UploadFields } from "../api/import-adapter";
import { fromIsoDate, toIsoDate } from "../model/iso-date";

interface BasketUploadFieldsProps {
  value: UploadFields;
  onChange: (value: UploadFields) => void;
  disabled?: boolean;
}

/** Поля загрузки версии: «Действует с» и необязательный период объёма продаж (иначе — из заголовка файла, Q-26). */
export function BasketUploadFields({ value, onChange, disabled = false }: BasketUploadFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const range: DateRange | undefined = value.salesPeriodFrom
    ? { from: fromIsoDate(value.salesPeriodFrom), to: fromIsoDate(value.salesPeriodTo) }
    : undefined;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("xlsx_import.f_valid_from")}</span>
        <ResponsiveDatePicker
          locale={locale}
          title={t("xlsx_import.f_valid_from")}
          placeholder={t("xlsx_import.pick_date")}
          disabled={disabled}
          value={fromIsoDate(value.validFrom)}
          onChange={(date) => date && onChange({ ...value, validFrom: toIsoDate(date) })}
        />
        <span className="text-label text-text-secondary">{t("xlsx_import.f_valid_from_hint")}</span>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("xlsx_import.f_sales_period")}</span>
        <ResponsiveDatePicker
          mode="range"
          locale={locale}
          title={t("xlsx_import.f_sales_period")}
          placeholder={t("xlsx_import.pick_period")}
          disabled={disabled}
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
          {t("xlsx_import.f_sales_period_hint")}
        </span>
      </div>
    </div>
  );
}
