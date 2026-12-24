import { z } from 'zod';
import {
  PeriodWeeksField,
  WeekRefSchema,
} from '../../../analytics/dto/period.dto';
import { BasketRefSchema } from '../../../dashboard/dto/dashboard-common.dto';
import { RegionFilterField } from '../../../wave-weeks/dto/wave-week.dto';
import {
  priceField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import { BasketFilterField } from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const BasketCostQuerySchema = z.object({
  ...RegionFilterField,
  ...BasketFilterField,
  ...PeriodWeeksField,
});

export type BasketCostQuery = z.infer<typeof BasketCostQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const BasketCostPointSchema = z
  .object({
    cost: priceField(
      'Стоимость корзины, сум: сумма медианных цен конкурентов по найденным SKU (до 2 знаков); `null` — ничего не нашли.',
      1_284_000,
    ),
    skus_found: count('Найдено SKU — «найдено N из M».', 118),
    skus_total: count('SKU в составе корзины волны — M в «N из M».', 120),
  })
  .meta({
    id: 'BasketCostPoint',
    description: 'Стоимость корзины в одной волне.',
  });

const BasketCostSeriesSchema = z
  .object({
    basket: BasketRefSchema,
    points: z.array(BasketCostPointSchema.nullable()).meta({
      description:
        'По оси `weeks`: стоимость в волне этой недели; `null` — у корзины нет волны в эту неделю (частота 2 недели или месяц).',
    }),
  })
  .meta({
    id: 'BasketCostSeries',
    description: 'Ряд стоимости одной корзины.',
  });

export const BasketCostWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.BasketCost),
    empty_reason: EmptyReasonField,
    weeks: z.array(WeekRefSchema).meta({
      description: 'Ось X — недели (волны) периода по возрастанию.',
    }),
    baskets: z.array(BasketCostSeriesSchema).meta({
      description: 'Ряды по корзинам (по коду).',
    }),
  })
  .meta({
    id: 'BasketCostWidget',
    description:
      '«Стоимость корзины»: сумма корзины KVI / SKVI / First Price по волнам — медианы цен конкурентов в своих регионах.',
  });

export type BasketCostWidgetData = z.infer<typeof BasketCostWidgetSchema>;
