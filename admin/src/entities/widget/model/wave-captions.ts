import type { Locale } from "@pm/i18n";
import { wavePeriod } from "@/shared/lib/format-values";

/** Элемент списка «по сборам»: один сбор корзины. */
export interface WaveEntry {
  basket: { id: string; name: string };
  wave_id: string;
  starts_at: string;
  ends_at: string;
}

/**
 * Подпись элемента по `wave_id`: название корзины, а если в списке у неё несколько сборов —
 * ещё и срок («KVI · 21–23 дек»).
 */
export function waveCaptions(
  entries: readonly WaveEntry[],
  locale: Locale,
): (entry: WaveEntry) => string {
  const counts = new Map<string, number>();
  for (const { basket } of entries) counts.set(basket.id, (counts.get(basket.id) ?? 0) + 1);
  return (entry) =>
    (counts.get(entry.basket.id) ?? 0) > 1
      ? `${entry.basket.name} · ${wavePeriod(entry.starts_at, entry.ends_at, locale)}`
      : entry.basket.name;
}
