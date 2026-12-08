import { z } from 'zod';
import {
  ChainRefSchema,
  chainRef,
} from '../../analytics/dto/analytics-refs.dto';
import type {
  ChainPromoFrequency,
  PromoFrequency,
} from '../domain/promo-frequency';

const weeksCount = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const interval = z.number().min(0).nullable().meta({
  description:
    '«В среднем раз в N недель»: среднее число недель между стартами соседних акций сети (до 0,1); меньше двух акций — `null`.',
  example: 3,
});

export const ChainPromoFrequencySchema = z
  .object({
    chain: ChainRefSchema,
    weeks_observed: weeksCount(
      'Недель (волн), где SKU видели в маркетах сети с ценой — N в «M из N».',
      12,
    ),
    weeks_with_promo: weeksCount(
      'Из них недель с акцией хотя бы в одном маркете сети — M в «M из N».',
      4,
    ),
    promotions: weeksCount(
      'Акций сети: подряд идущие недели с акцией считаются одной.',
      2,
    ),
    average_interval_weeks: interval,
  })
  .meta({
    id: 'ChainPromoFrequency',
    description: 'Частота акций SKU в одной сети за период.',
  });

export const PromoSummarySchema = z
  .object({
    weeks_observed: weeksCount(
      'Недель (волн) периода, где SKU видели хотя бы у одного конкурента.',
      12,
    ),
    weeks_with_promo: weeksCount(
      'Из них недель, где хотя бы у одного конкурента была акция.',
      6,
    ),
    promotions: weeksCount(
      '«Акций за N нед.»: сумма акций по сетям (подряд идущие недели с акцией в сети — одна акция).',
      4,
    ),
    average_interval_weeks: interval,
    average_discount_percent: z.number().min(0).max(100).nullable().meta({
      description:
        '«Средняя скидка», %: среднее по эпизодам, где скидка известна (до 0,1); `null` — нет таких.',
      example: 23,
    }),
    chains: z.array(ChainPromoFrequencySchema).meta({
      description:
        'Частота по сетям (по названию), в том числе сети без акций.',
    }),
  })
  .meta({
    id: 'PromoSummary',
    description:
      'Сводка акций SKU за период по всем отобранным конкурентам (без учёта фильтра механики).',
  });

export type PromoSummaryDto = z.infer<typeof PromoSummarySchema>;

function chainDto(chain: ChainPromoFrequency) {
  return {
    chain: chainRef(chain.chain),
    weeks_observed: chain.weeksObserved,
    weeks_with_promo: chain.weeksWithPromo,
    promotions: chain.promotions,
    average_interval_weeks: chain.averageIntervalWeeks,
  };
}

export function toPromoSummaryDto(frequency: PromoFrequency): PromoSummaryDto {
  return {
    weeks_observed: frequency.weeksObserved,
    weeks_with_promo: frequency.weeksWithPromo,
    promotions: frequency.promotions,
    average_interval_weeks: frequency.averageIntervalWeeks,
    average_discount_percent: frequency.averageDiscountPercent,
    chains: frequency.chains.map(chainDto),
  };
}
