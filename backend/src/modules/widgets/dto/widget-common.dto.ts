import { z } from 'zod';
import { ANALYTICS_EXAMPLE } from '../../analytics/dto/analytics-refs.dto';
import { WaveWeekSchema } from '../../wave-weeks/dto/wave-week.dto';
import { WidgetEmptyReason, type WidgetType } from '../widget.enums';

/** Дискриминатор ответа: `type` — тип виджета (как в пути). */
export const widgetTypeField = <T extends WidgetType>(type: T) =>
  z.literal(type).meta({
    description: 'Тип виджета — дискриминатор ответа.',
    example: type,
  });

export const WidgetWaveField = WaveWeekSchema.nullable().meta({
  description:
    'Выбранная неделя и её волны (после фильтра корзины); `null` — видимых волн нет, данные пустые.',
});

export const EmptyReasonField = z.enum(WidgetEmptyReason).nullable().meta({
  description:
    'Почему данных нет; `null` — данные есть. `no_collections` — нет сборов под фильтры; `no_prices` — сборы есть, цены ещё не внесены; `no_selection_data` — цены есть, но не по выбранному товару, сети или категории; `no_earlier_collection` — не с чем сравнить: нет более раннего сбора корзины с ценами (при `previous_wave` нужны два сбора, при `month` нет сбора месячной давности); `no_common_prices` — в двух сборах нет товаров с ценой в одном маркете; `no_price_rise` — ничего не подорожало; `no_visits` — операторы ещё не собирали. Чужой регион в фильтре — не причина, а 403.',
  example: null,
});

export const CategoryRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id категории.',
      example: ANALYTICS_EXAMPLE.categoryId,
    }),
    name_ru: z
      .string()
      .meta({ description: 'Название на русском.', example: 'Молочное' }),
    name_uz: z.string().nullable().meta({
      description: 'Название на узбекском; `null` — не заполнено.',
      example: 'Sut mahsulotlari',
    }),
    name_en: z.string().nullable().meta({
      description: 'Название на английском; `null` — не заполнено.',
      example: 'Dairy',
    }),
  })
  .meta({ id: 'WidgetCategoryRef', description: 'Категория SKU.' });

export type CategoryRef = z.infer<typeof CategoryRefSchema>;

/** Цена, сум (до 2 знаков после запятой). */
export const priceField = (description: string, example: number | null) =>
  z.number().min(0).nullable().meta({ description, example });

/** Изменение, % (до 0,1; может быть отрицательным). */
export const changeField = (description: string, example: number | null) =>
  z.number().nullable().meta({ description, example });

/** Категория из выборки (`categories` через left join) → ответ API. */
export function categoryRef(category: {
  id: string | null;
  nameRu: string | null;
  nameUz: string | null;
  nameEn: string | null;
}): CategoryRef | null {
  if (category.id === null || category.nameRu === null) return null;
  return {
    id: category.id,
    name_ru: category.nameRu,
    name_uz: category.nameUz,
    name_en: category.nameEn,
  };
}
