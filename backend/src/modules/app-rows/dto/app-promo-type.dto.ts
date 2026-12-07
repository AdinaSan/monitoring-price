import { z } from 'zod';
import { PromoInputField } from '../../../common/enums';

export const AppPromoTypeSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id типа промо (`promo.type_id` строки).',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    code: z
      .string()
      .meta({ description: 'Стабильный код.', example: 'one_plus_one' }),
    name_ru: z.string().meta({ description: 'Название (RU).', example: '1+1' }),
    name_uz: z.string().meta({ description: 'Название (UZ).', example: '1+1' }),
    name_en: z.string().meta({ description: 'Название (EN).', example: '1+1' }),
    paid_qty: z
      .int()
      .nullable()
      .meta({ description: 'N в механике N+M; `null` — не N+M.', example: 1 }),
    free_qty: z
      .int()
      .nullable()
      .meta({ description: 'M в механике N+M.', example: 1 }),
    input_fields: z.array(z.enum(PromoInputField)).meta({
      description:
        'Какие поля показать оператору: `regular_price`, `promo_until`, `discount_percent`, `mechanic_note`, `card_price` (цена по карте, Q-44).',
      example: [PromoInputField.PromoUntil],
    }),
  })
  .meta({
    id: 'AppPromoType',
    description: 'Механика промо для карточки SKU.',
  });

export const AppPromoTypeListSchema = z
  .object({
    items: z
      .array(AppPromoTypeSchema)
      .meta({ description: 'Видимые в Mini App механики, по порядку.' }),
  })
  .meta({ id: 'AppPromoTypeList' });

export type AppPromoType = z.infer<typeof AppPromoTypeSchema>;
export type AppPromoTypeList = z.infer<typeof AppPromoTypeListSchema>;
