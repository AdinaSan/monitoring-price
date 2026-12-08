import { z } from 'zod';
import { PaginationMetaSchema } from '../../../common/dto/pagination.dto';
import { SkuRefSchema } from '../../analytics/dto/analytics-refs.dto';
import { WeekRefSchema } from '../../analytics/dto/period.dto';
import { PromoEpisodeSchema } from './promo-episode.dto';
import { PromoSummarySchema } from './promo-summary.dto';

export const PromoPeriodSchema = z
  .object({
    weeks: z.array(WeekRefSchema).meta({
      description:
        'Недели (волны) периода по возрастанию — ось сетки; пусто — видимых волн нет.',
    }),
  })
  .meta({ id: 'PromoPeriod', description: 'Период выборки.' });

export const PromoHistorySchema = z
  .object({
    sku: SkuRefSchema,
    period: PromoPeriodSchema,
    summary: PromoSummarySchema,
    items: z.array(PromoEpisodeSchema).meta({
      description:
        'Эпизоды акций текущей страницы: сначала свежие (по последней волне), затем по сети и маркету.',
    }),
    meta: PaginationMetaSchema,
  })
  .meta({
    id: 'PromoHistory',
    description:
      'История промо конкурентов по SKU (BE-7.03): эпизоды акций по маркетам и сводка частоты.',
  });

export type PromoHistory = z.infer<typeof PromoHistorySchema>;
