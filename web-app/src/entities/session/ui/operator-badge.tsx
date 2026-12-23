import type { Locale } from "@pm/i18n";
import { Avatar } from "@pm/ui";
import type { AppRegion } from "@/shared/api/app";
import { useLocale } from "@/shared/i18n/use-locale";
import { useOperator } from "../model/use-operator";

function regionName(region: AppRegion, locale: Locale): string {
  switch (locale) {
    case "ru":
      return region.name_ru;
    case "uz":
      return region.name_uz;
    case "en":
      return region.name_en;
  }
}

/** Сколько регионов называем в шапке, остальные — «+N». */
const NAMED_REGIONS = 1;

function regionsLabel(regions: readonly AppRegion[], locale: Locale): string {
  const names = regions.map((region) => regionName(region, locale));
  const shown = names.slice(0, NAMED_REGIONS).join(", ");
  return names.length > NAMED_REGIONS ? `${shown} +${names.length - NAMED_REGIONS}` : shown;
}

/** Имя и регионы оператора в шапке: аватар с инициалами и две строки текста. */
export function OperatorBadge() {
  const operator = useOperator();
  const locale = useLocale();
  if (!operator) return <span />;
  return (
    <div data-slot="operator-badge" className="flex min-w-0 items-center gap-3">
      <Avatar name={operator.full_name} size="md" />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-body-strong">{operator.full_name}</span>
        <span className="truncate text-label text-text-secondary">
          {regionsLabel(operator.regions, locale)}
        </span>
      </div>
    </div>
  );
}
