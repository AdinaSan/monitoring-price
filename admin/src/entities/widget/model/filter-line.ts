import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { weekPeriod } from "@/entities/dashboard";
import type { WidgetCatalogItem, WidgetData, WidgetFilters } from "@/shared/api";
import { wavePeriod } from "@/shared/lib/format-values";
import { supportsFilter } from "./filters";
import { DEFAULT_LIMIT, DEFAULT_WEEKS } from "./options";

/** Названия выбранных в фильтрах объектов: в самих фильтрах только id. */
export interface FilterNames {
  region?: string;
  chain?: string;
  basket?: string;
  category?: string;
}

interface FilterLineInput {
  item: WidgetCatalogItem;
  /** Фильтры запроса — уже с регионом шапки. */
  filters: WidgetFilters;
  data: WidgetData | undefined;
  names: FilterNames;
  /** Сбор закреплён в настройках — о нём отдельная пометка, в строке не повторяем. */
  pinned?: boolean;
  t: TFunction;
  locale: Locale;
}

const SEPARATOR = " · ";

/** Даты сбора: того, что реально пришло, а пока ответа нет или он за другую неделю — выбранной недели. */
export function collectionPeriod(
  filters: WidgetFilters,
  data: WidgetData | undefined,
  locale: Locale,
): string | undefined {
  const { iso_year: isoYear, number } = filters;
  const wave = data && "wave" in data ? data.wave : undefined;
  const requested = isoYear === undefined || (wave?.iso_year === isoYear && wave.number === number);
  if (requested && wave?.starts_at && wave.ends_at) {
    return wavePeriod(wave.starts_at, wave.ends_at, locale);
  }
  return isoYear === undefined || number === undefined
    ? undefined
    : weekPeriod({ isoYear, number }, locale);
}

/** Сбор — датами; до ответа, если неделя не выбрана, — «последний сбор». */
function collection({ filters, data, t, locale }: FilterLineInput): string | undefined {
  const period = collectionPeriod(filters, data, locale);
  if (period) return period;
  const noWave = data && "wave" in data && data.wave === null;
  return filters.wave_id !== undefined || noWave ? undefined : t("widgets.line.latest");
}

/**
 * Строка «что сейчас показано»: выбранные фильтры и значения по умолчанию, которые меняют смысл
 * чисел (период, сравнение, топ). «Все регионы / корзины / сети» не пишем — только длиннее.
 */
export function filterLine(input: FilterLineInput): string {
  const { item, filters, data, names, t } = input;
  const has = (key: Parameters<typeof supportsFilter>[1]) => supportsFilter(item, key);
  return [
    data && "sku" in data ? data.sku.name : undefined,
    names.chain,
    names.region,
    names.basket,
    names.category,
    has("wave") && !input.pinned ? collection(input) : undefined,
    has("weeks") ? t("widgets.line.weeks", { count: filters.weeks ?? DEFAULT_WEEKS }) : undefined,
    has("compare") ? t(`widgets.line.compare.${filters.compare ?? "previous_wave"}`) : undefined,
    has("limit") ? t("widgets.option.limit", { count: filters.limit ?? DEFAULT_LIMIT }) : undefined,
    has("sort") ? t(`widgets.line.sort.${filters.sort ?? "rows"}`) : undefined,
  ]
    .filter(Boolean)
    .join(SEPARATOR);
}
