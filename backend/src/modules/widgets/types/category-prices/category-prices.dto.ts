import { z } from 'zod';
import {
  CategoryRefSchema,
  changeField,
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  CompareField,
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';
import { ComparisonField } from '../top-risers/top-risers.dto';

export const CategoryPricesQuerySchema = withWaveRefinements(
  z.object({ ...WaveScopeFields, ...CompareField }),
);

export type CategoryPricesQuery = z.infer<typeof CategoryPricesQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const CategoryPriceChangeSchema = z
  .object({
    category: CategoryRefSchema.nullable().meta({
      description: 'Категория; `null` — SKU без категории.',
    }),
    skus: count('SKU категории, которые удалось сравнить.', 14),
    change_percent: changeField(
      'Средний рост цены SKU категории, % (простое среднее по SKU, до 0,1).',
      8,
    ),
    rising: count('Сколько SKU подорожало.', 9),
    falling: count('Сколько SKU подешевело.', 2),
  })
  .meta({
    id: 'CategoryPriceChange',
    description: 'Изменение цен в одной категории.',
  });

export const CategoryPricesWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.CategoryPrices),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    compare: ComparisonField,
    categories: z.array(CategoryPriceChangeSchema).meta({
      description: 'Категории по убыванию роста цен.',
    }),
  })
  .meta({
    id: 'CategoryPricesWidget',
    description:
      '«Цены по категориям»: средний рост цен по категориям к прошлой волне или месяцу.',
  });

export type CategoryPricesWidgetData = z.infer<
  typeof CategoryPricesWidgetSchema
>;
