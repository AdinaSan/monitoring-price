import { appIcons, cn, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName, useRegion } from "@/entities/region";
import { useLocale } from "@/shared/i18n";

/** Статичная подпись региона для пользователя с единственным вариантом: название региона или «Все регионы». */
export function RegionLabel({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { region } = useRegion();
  return (
    <span
      className={cn(
        "inline-flex min-h-tap items-center gap-2 text-body text-text-secondary",
        className,
      )}
      title={t("region.label")}
    >
      <Icon icon={appIcons.store} size="sm" />
      {region ? regionName(region, locale) : t("region.all")}
    </span>
  );
}
