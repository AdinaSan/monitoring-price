import { z } from 'zod';
import { ANALYTICS_EXAMPLE } from '../../analytics/dto/analytics-refs.dto';
import { WaveWeekSchema } from '../../wave-weeks/dto/wave-week.dto';
import type { WidgetType } from '../widget.enums';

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
