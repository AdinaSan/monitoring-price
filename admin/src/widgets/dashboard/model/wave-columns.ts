import type { Locale } from "@pm/i18n";
import type { WaveWeek } from "@/shared/api";
import { wavePeriod } from "@/shared/lib/format-values";

export interface WaveColumn {
  /** Id волны: колонка и ключ ячейки. */
  id: string;
  basketId: string;
  /** Код корзины; когда у неё в неделе несколько волн — с периодом сбора: «KVI · 21–23 дек». */
  label: string;
}

/** Колонки матрицы — по одной на волну недели, в порядке ответа (код корзины, затем старт). */
export function waveColumns(waves: WaveWeek["waves"], locale: Locale): WaveColumn[] {
  const perBasket = new Map<string, number>();
  for (const { basket } of waves) perBasket.set(basket.id, (perBasket.get(basket.id) ?? 0) + 1);
  return waves.map(({ id, basket, starts_at, ends_at }) => ({
    id,
    basketId: basket.id,
    label:
      (perBasket.get(basket.id) ?? 0) > 1
        ? `${basket.code} · ${wavePeriod(starts_at, ends_at, locale)}`
        : basket.code,
  }));
}
