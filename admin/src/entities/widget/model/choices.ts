import type { TFunction } from "i18next";
import type { WidgetCatalogItem } from "@/shared/api";
import { orderedFilters } from "./filters";

const lowerFirst = (text: string) => text.charAt(0).toLocaleLowerCase() + text.slice(1);

/**
 * «Можно выбрать» в каталоге: настройки из описания виджета словами. Подписи — те же, что у полей
 * настроек (`widgets.filter.<ключ>`), поэтому список не расходится с формой.
 */
export function choiceList(item: WidgetCatalogItem, t: TFunction): string {
  const required = new Set(item.filters.filter((f) => f.required).map((f) => f.key));
  return orderedFilters(item)
    .map((key) => {
      const label = lowerFirst(t(`widgets.filter.${key}`));
      return required.has(key) ? t("widgets.card.required_choice", { label }) : label;
    })
    .join(", ");
}
