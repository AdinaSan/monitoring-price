import { ResponsiveDatePicker, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useBaskets } from "@/entities/basket";
import { regionName, useRegions } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import type { UploadFields } from "../api/import-adapter";
import { fromIsoDate, toIsoDate } from "../model/iso-date";

/** Корзин единицы — одна страница API. */
const BASKETS_PAGE = 100;

interface HistoryUploadFieldsProps {
  value: UploadFields;
  onChange: (value: UploadFields) => void;
}

/** Поля загрузки прошлой волны: корзина, регион цен файла и дата старта волны (не позже сегодня). */
export function HistoryUploadFields({ value, onChange }: HistoryUploadFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const baskets = useBaskets({ page: 1, page_size: BASKETS_PAGE });
  const regions = useRegions();
  const basketOptions: SelectOption[] = (baskets.data?.items ?? []).map((basket) => ({
    value: basket.id,
    label: basket.name,
  }));
  const regionOptions: SelectOption[] = (regions.data ?? []).map((region) => ({
    value: region.id,
    label: regionName(region, locale),
  }));
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("xlsx_import.f_basket")}</span>
        <ResponsiveSelect
          title={t("xlsx_import.f_basket")}
          placeholder={t("xlsx_import.pick_basket")}
          options={basketOptions}
          value={value.basketId}
          onValueChange={(basketId) => onChange({ ...value, basketId })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("xlsx_import.f_region")}</span>
        <ResponsiveSelect
          title={t("xlsx_import.f_region")}
          placeholder={t("xlsx_import.pick_region")}
          options={regionOptions}
          value={value.regionId}
          onValueChange={(regionId) => onChange({ ...value, regionId })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("xlsx_import.f_wave_date")}</span>
        <ResponsiveDatePicker
          locale={locale}
          title={t("xlsx_import.f_wave_date")}
          placeholder={t("xlsx_import.pick_date")}
          disabledDays={{ after: new Date() }}
          value={fromIsoDate(value.validFrom)}
          onChange={(date) => date && onChange({ ...value, validFrom: toIsoDate(date) })}
        />
        <span className="text-label text-text-secondary">{t("xlsx_import.f_wave_date_hint")}</span>
      </div>
    </div>
  );
}
