import { z } from 'zod';
import {
  ANALYTICS_EXAMPLE,
  SkuRefSchema,
} from '../../../analytics/dto/analytics-refs.dto';
import {
  CategoryRefSchema,
  changeField,
  priceField,
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  CompareField,
  LimitField,
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { PriceComparison, WidgetType } from '../../widget.enums';

export const CategoryFilterField = {
  category_id: z.uuid().optional().meta({
    description: 'Только SKU этой категории.',
    example: ANALYTICS_EXAMPLE.categoryId,
  }),
} as const;

export const TopRisersQuerySchema = withWaveRefinements(
  z.object({
    ...WaveScopeFields,
    ...CategoryFilterField,
    ...CompareField,
    ...LimitField,
  }),
);

export type TopRisersQuery = z.infer<typeof TopRisersQuerySchema>;

export const ComparisonField = z.enum(PriceComparison).meta({
  description: 'С чем сравнивали (как в запросе).',
  example: PriceComparison.PreviousWave,
});

const TopRiserSchema = z
  .object({
    sku: SkuRefSchema,
    category: CategoryRefSchema.nullable().meta({
      description: 'Категория SKU; `null` — без категории.',
    }),
    previous_price: priceField(
      'Средняя цена по тем же маркетам в сборе сравнения той же корзины из более ранней недели, сум.',
      11_200,
    ),
    current_price: priceField(
      'Средняя цена по тем же маркетам в выбранном сборе, сум. От корзины берётся один сбор недели — последний с ценами.',
      12_544,
    ),
    change_percent: changeField(
      'Рост цены, % (до 0,1): среднее по маркетам (сейчас / тогда − 1) × 100.',
      12,
    ),
    stores: z.int().min(1).meta({
      description: 'Сколько маркетов сравнили (SKU с ценой в обеих волнах).',
      example: 8,
    }),
  })
  .meta({ id: 'TopRiser', description: 'Подорожавший SKU.' });

export const TopRisersWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.TopRisers),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    compare: ComparisonField,
    items: z.array(TopRiserSchema).meta({
      description:
        'Только подорожавшие SKU, по убыванию роста (до `limit`). Пусто — нет волны сравнения или роста.',
    }),
  })
  .meta({
    id: 'TopRisersWidget',
    description:
      '«Самые подорожавшие»: топ SKU по росту цены к прошлой волне или месяцу.',
  });

export type TopRisersWidgetData = z.infer<typeof TopRisersWidgetSchema>;
