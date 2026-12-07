import type { TFunction } from "i18next";
import type { MetricPreviewItem } from "@/shared/api";

/** Названия по id, которые удалось получить; чего нет — показываем, что есть. */
export interface PreviewLookups {
  chains: ReadonlyMap<string, string>;
  regions: ReadonlyMap<string, string>;
  categories: ReadonlyMap<string, string>;
  skus: ReadonlyMap<string, string>;
}

export interface PreviewLabel {
  /** Главная подпись строки: SKU, сеть, категория, КМ, регион или «Вся волна». */
  title: string;
  /** Остальные части разреза для мета-строки. */
  parts: string[];
}

/** Короткий хвост id, если названия нет в справочниках (архивные записи, страница списка короче). */
const UNKNOWN_ID_TAIL = 6;

function nameOf(map: ReadonlyMap<string, string>, id: string): string {
  return map.get(id) ?? `…${id.slice(-UNKNOWN_ID_TAIL)}`;
}

/** Разрез строки предпросмотра по названиям: SKU → сеть → категория → КМ → регион. */
export function previewLabel(
  item: Pick<MetricPreviewItem, "chain_id" | "region_id" | "sku_id" | "category_id" | "km_number">,
  lookups: PreviewLookups,
  t: TFunction,
): PreviewLabel {
  const parts = [
    item.sku_id === null ? null : nameOf(lookups.skus, item.sku_id),
    item.chain_id === null ? null : nameOf(lookups.chains, item.chain_id),
    item.category_id === null ? null : nameOf(lookups.categories, item.category_id),
    item.km_number === null ? null : t("metrics.preview_km", { number: item.km_number }),
    item.region_id === null ? null : nameOf(lookups.regions, item.region_id),
  ].filter((part): part is string => part !== null);
  const [title, ...rest] = parts;
  return { title: title ?? t("metrics.preview_all"), parts: rest };
}
