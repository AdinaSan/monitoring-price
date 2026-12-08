import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionSelectOption, useRegion } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import { RegionLabel } from "./RegionLabel";
import { RegionList } from "./RegionList";

interface RegionSelectProps {
  /** `select` — компактный выбор в шапке; `list` — строки-радио для шторки меню (без вложенных шторок). */
  variant?: "select" | "list";
}

/**
 * Переключатель региона (RegionSelect): на десктопе выпадающий список, на телефоне шторка снизу;
 * при длинном списке — с поиском по названиям на RU/UZ/EN.
 * «Все регионы» — только у пользователей с доступом ко всем. Один вариант — статичная подпись.
 */
export function RegionSelect({ variant = "select" }: RegionSelectProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { options, selected, setRegion, isSingle } = useRegion();

  if (isSingle) return <RegionLabel />;

  const items: SelectOption[] = options.map((option) =>
    option.region
      ? { ...regionSelectOption(option.region, locale), value: option.value }
      : { value: option.value, label: t("region.all") },
  );

  if (variant === "list") {
    return <RegionList items={items} value={selected} onValueChange={setRegion} />;
  }

  return (
    <ResponsiveSelect
      title={t("region.label")}
      placeholder={t("region.all")}
      options={items}
      value={selected}
      onValueChange={setRegion}
      className="min-h-tap w-auto max-w-64 min-w-44"
    />
  );
}
