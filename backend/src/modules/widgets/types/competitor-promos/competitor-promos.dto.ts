import { z } from 'zod';
import {
  ChainRefSchema,
  SkuRefSchema,
} from '../../../analytics/dto/analytics-refs.dto';
import { WeekRefSchema } from '../../../analytics/dto/period.dto';
import { PromoCell } from '../../../promo-history/domain/promo-grid';
import { PromoEpisodeSchema } from '../../../promo-history/dto/promo-episode.dto';
import { PromoHistoryFilterFields } from '../../../promo-history/dto/promo-history-query.dto';
import { PromoSummarySchema } from '../../../promo-history/dto/promo-summary.dto';
import { widgetTypeField, EmptyReasonField } from '../../dto/widget-common.dto';
import { LimitField } from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const CompetitorPromosQuerySchema = z.object({
  ...PromoHistoryFilterFields,
  ...LimitField,
});

export type CompetitorPromosQuery = z.infer<typeof CompetitorPromosQuerySchema>;

const PromoGridRowSchema = z
  .object({
    chain: ChainRefSchema,
    cells: z.array(z.enum(PromoCell)).meta({
      description:
        'По оси `weeks`: `promo` — акция хотя бы в одном маркете сети, `regular` — видели без акции, `none` — не видели (маркет не собран или товара нет).',
      example: [PromoCell.Regular, PromoCell.Promo, PromoCell.None],
    }),
  })
  .meta({ id: 'PromoGridRow', description: 'Строка сетки «сеть × неделя».' });

export const CompetitorPromosWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.CompetitorPromos),
    empty_reason: EmptyReasonField,
    sku: SkuRefSchema,
    weeks: z.array(WeekRefSchema).meta({
      description: 'Ось сетки — недели (волны) периода по возрастанию.',
    }),
    grid: z.array(PromoGridRowSchema).meta({
      description: 'Сетка «сеть × неделя» (сети по названию).',
    }),
    summary: PromoSummarySchema,
    episodes: z.array(PromoEpisodeSchema).meta({
      description:
        'Последние эпизоды акций (до `limit`), сначала свежие. Полный список — `GET /admin/promo-history`.',
    }),
    episodes_total: z.int().min(0).meta({
      description: 'Всего эпизодов за период.',
      example: 4,
    }),
  })
  .meta({
    id: 'CompetitorPromosWidget',
    description:
      '«Промо конкурентов по SKU»: когда товар был по акции в каждой сети (сеть, период, акционная и регулярная цена, % скидки, механика, частота).',
  });

export type CompetitorPromosWidgetData = z.infer<
  typeof CompetitorPromosWidgetSchema
>;
