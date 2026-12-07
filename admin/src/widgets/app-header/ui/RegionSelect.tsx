import { ChoiceGroup, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName, useRegion } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import { RegionLabel } from "./RegionLabel";

interface RegionSelectProps {
  /** `select` — компактный выбор в шапке; `list` — строки-радио для шторки меню (без вложенных шторок). */
  variant?: "select" | "list";
}

/**
 * Переключатель региона (RegionSelect): на десктопе выпадающий список, на телефоне шторка снизу.
 * «Все регионы» — только у пользователей с доступом ко всем. Один вариант — статичная подпись.
 */
export function RegionSelect({ variant = "select" }: RegionSelectProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { options, selected, setRegion, isSingle } = useRegion();

  if (isSingle) return <RegionLabel />;

  const items: SelectOption[] = options.map((option) => ({
    value: option.value,
    label: option.region ? regionName(option.region, locale) : t("region.all"),
  }));

  if (variant === "list") {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-label text-text-secondary">{t("region.label")}</span>
        <ChoiceGroup
          aria-label={t("region.label")}
          options={items}
          value={selected}
          onValueChange={setRegion}
        />
      </div>
    );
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
