import type { Locale } from "@pm/i18n";
import type { IndexLabels } from "@/entities/price-index";
import { wavePeriod } from "@/shared/lib/format-values";
import type { IndexPageState } from "./use-index-page";

/** «KVI · 7–9 дек» — когда за неделю у корзины несколько сборов и надо подписать показанный. */
export function shownCollectionLabel(
  { severalCollections, wave }: Pick<IndexPageState, "severalCollections" | "wave">,
  labels: IndexLabels,
  locale: Locale,
): string | null {
  if (!severalCollections || !wave?.ends_at) return null;
  return `${labels.basketCode(wave.basket_id)} · ${wavePeriod(wave.starts_at, wave.ends_at, locale)}`;
}
