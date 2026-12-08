import { z } from 'zod';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { ANALYTICS_EXAMPLE } from '../../analytics/dto/analytics-refs.dto';
import { PeriodWeeksField } from '../../analytics/dto/period.dto';
import { RegionFilterField } from '../../wave-weeks/dto/wave-week.dto';

/** Фильтры истории промо SKU — общие для списка (BE-7.03) и виджета «Промо конкурентов по SKU». */
export const PromoHistoryFilterFields = {
  sku_id: z.uuid().meta({
    description:
      'SKU, по которому смотрим акции конкурентов. Нет такого SKU — 404.',
    example: ANALYTICS_EXAMPLE.skuId,
  }),
  ...RegionFilterField,
  chain_id: z.uuid().optional().meta({
    description: 'Только эта сеть (или базар). Не задана — все конкуренты.',
    example: ANALYTICS_EXAMPLE.chainId,
  }),
  ...PeriodWeeksField,
} as const;

export const PromoHistoryQuerySchema = PaginationQuerySchema.extend({
  ...PromoHistoryFilterFields,
  promo_type_id: z.uuid().optional().meta({
    description:
      'Только эпизоды с этой механикой (тип промо). На сводку частоты не влияет.',
    example: ANALYTICS_EXAMPLE.promoTypeId,
  }),
});

export type PromoHistoryQuery = z.infer<typeof PromoHistoryQuerySchema>;
