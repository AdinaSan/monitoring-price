import { z } from 'zod';
import { PackUnit } from '../../../common/enums';

/** Бренд аналога, символов. */
export const ANALOG_BRAND_MAX_LENGTH = 100;
/** Описание аналога и заметка к промо, символов. */
export const ROW_DETAIL_TEXT_MAX_LENGTH = 300;
/** Скидка, %. */
const DISCOUNT_MIN = 0;
const DISCOUNT_MAX = 100;

const text = (description: string) =>
  z
    .string()
    .trim()
    .max(ROW_DETAIL_TEXT_MAX_LENGTH)
    .nullable()
    .optional()
    .meta({ description, example: null });

export const AnalogInputSchema = z
  .object({
    brand: z.string().trim().min(1).max(ANALOG_BRAND_MAX_LENGTH).meta({
      description: 'Бренд аналога.',
      example: 'Lactel',
    }),
    pack_qty: z.number().positive().meta({
      description: 'Фасовка аналога: количество в единицах `pack_unit`.',
      example: 900,
    }),
    pack_unit: z.enum(PackUnit).meta({
      description: 'Единица фасовки аналога: `g`, `kg`, `ml`, `l`, `pcs`.',
      example: PackUnit.Gram,
    }),
    description: text('Чем аналог отличается (вкус, жирность), если важно.'),
  })
  .meta({
    id: 'AnalogInput',
    description:
      'Аналог вместо нашего SKU (BE-4.01): `shelf_price` — цена аналога за его упаковку; сервер пересчитывает её на нашу фасовку (`price_per_our_pack`): «900 г за 29 900 → 33 222,22 за 1 кг».',
  });

export const BazaarInputSchema = z
  .object({
    min_price: z
      .int()
      .positive()
      .meta({ description: 'Минимальная цена, сум.', example: 9_000 }),
    max_price: z
      .int()
      .positive()
      .meta({ description: 'Максимальная цена, сум.', example: 12_000 }),
  })
  .refine((range) => range.min_price <= range.max_price, {
    path: ['min_price'],
    error: 'min_price must be less than or equal to max_price',
  })
  .meta({
    id: 'BazaarInput',
    description:
      'Цена на базаре диапазоном (BE-4.02), только в маркетах вида `bazaar`. Вместо `shelf_price`: цена на полке = средняя `(min + max) / 2`, она идёт в PI.',
  });

export const PromoInputSchema = z
  .object({
    type_id: z.uuid().nullable().optional().meta({
      description:
        'Механика из типов промо (`GET /app/promo-types`); `null` — промо только по ценам (полка ниже регулярной).',
      example: null,
    }),
    discount_percent: z
      .number()
      .min(DISCOUNT_MIN)
      .max(DISCOUNT_MAX)
      .nullable()
      .optional()
      .meta({
        description: 'Скидка, % (0–100), если указана на ценнике.',
        example: 20,
      }),
    until: z.iso.date().nullable().optional().meta({
      description: '«Акция до» (YYYY-MM-DD), если указано на ценнике.',
      example: '2027-01-20',
    }),
    note: text('Заметка к акции.'),
    card_price: z.int().positive().nullable().optional().meta({
      description:
        'Цена по карте магазина, сум (Q-44), если на ценнике две цены; `shelf_price` — цена без карты. Не выше `shelf_price`. Какая цена идёт в PI — правило типа промо «Цена по карте».',
      example: 13_990,
    }),
  })
  .meta({
    id: 'PromoInput',
    description:
      'Детали промо (BE-4.03). Промо определяется само (полка ниже регулярной) или по выбранной механике.',
  });

export type AnalogInput = z.infer<typeof AnalogInputSchema>;
export type BazaarInput = z.infer<typeof BazaarInputSchema>;
export type PromoInput = z.infer<typeof PromoInputSchema>;
