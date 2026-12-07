import type { Operator, OperatorListItem } from "../types";

/** Неделя волны мока (как у волн `baskets-seed`): ISO 2026, неделя 49. */
const MOCK_WAVE_WEEK = { iso_year: 2026, number: 49 } as const;
const ROWS_PER_MARKET = 40;
const WARNING_SHARE_STEP = 3.5;
const MARKETS_CYCLE = 4;

/**
 * Активность оператора в списке (`OperatorListItem.activity`): детерминированные числа по позиции
 * в сиде, чтобы колонки списка были заполнены; у приглашённых и отключённых — нули.
 */
export function withActivity(operator: Operator, index: number): OperatorListItem {
  const working = operator.status === "active";
  const markets = working ? (index % MARKETS_CYCLE) + 1 : 0;
  return {
    ...operator,
    activity: {
      current_market: null,
      wave: MOCK_WAVE_WEEK,
      markets,
      rows_checked: markets * ROWS_PER_MARKET,
      warning_share_percent: working ? Math.round(index * WARNING_SHARE_STEP * 10) / 10 : null,
    },
  };
}
