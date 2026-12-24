import { z } from 'zod';
import { COMPOSITION_LIST_MAX } from '../composition.constants';
import { BasketChosenSkuListSchema } from './composition.dto';

export const SkuCodesFileResultSchema = z
  .object({
    items: BasketChosenSkuListSchema.shape.items.meta({
      description: `Действующие SKU справочника, найденные по кодам файла, в порядке файла (не больше ${COMPOSITION_LIST_MAX}).`,
    }),
    unknown_codes: z.array(z.string()).meta({
      description:
        'Коды из файла, которых нет в справочнике SKU (первые 100). Такие товары сначала добавляют в справочник.',
      example: ['999001'],
    }),
    unknown_count: z.int().min(0).meta({
      description: 'Сколько всего кодов не найдено.',
      example: 1,
    }),
    archived_codes: z.array(z.string()).meta({
      description: 'Коды SKU, которые в архиве справочника (первые 100).',
      example: [],
    }),
    archived_count: z.int().min(0).meta({
      description: 'Сколько всего кодов в архиве.',
      example: 0,
    }),
    duplicates: z.int().min(0).meta({
      description:
        'Сколько строк повторяли уже встреченный код (учтён один раз).',
      example: 0,
    }),
    unreadable: z.int().min(0).meta({
      description:
        'Сколько ячеек с кодом не удалось прочитать (формула с ошибкой и т. п.).',
      example: 0,
    }),
    over_limit: z
      .int()
      .min(0)
      .meta({
        description: `Сколько найденных SKU не вошло в ответ из-за предела ${COMPOSITION_LIST_MAX}.`,
        example: 0,
      }),
  })
  .meta({
    id: 'SkuCodesFileResult',
    description:
      'Разбор файла со списком товаров корзины. Ничего не сохраняется: найденные SKU мастер отмечает в списке.',
  });

export type SkuCodesFileResult = z.infer<typeof SkuCodesFileResultSchema>;
