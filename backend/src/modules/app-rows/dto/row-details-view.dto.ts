import {
  PHOTO_URL_EXAMPLE,
  THUMB_URL_EXAMPLE,
} from '../../photos/dto/photo.dto';
import { z } from 'zod';
import { PackUnit } from '../../../common/enums';

/** Аналог, базар и промо в ответе строки (S4); `null` — не задано. */
export const AppRowAnalogSchema = z
  .object({
    brand: z
      .string()
      .meta({ description: 'Бренд аналога.', example: 'Lactel' }),
    pack_qty: z
      .number()
      .meta({ description: 'Фасовка аналога.', example: 900 }),
    pack_unit: z.enum(PackUnit).meta({
      description: 'Единица фасовки аналога.',
      example: PackUnit.Gram,
    }),
    description: z
      .string()
      .nullable()
      .meta({ description: 'Описание аналога.', example: null }),
  })
  .meta({ id: 'AppRowAnalog' });

export const AppRowBazaarSchema = z
  .object({
    min_price: z
      .int()
      .meta({ description: 'Минимальная цена, сум.', example: 9_000 }),
    max_price: z
      .int()
      .meta({ description: 'Максимальная цена, сум.', example: 12_000 }),
    avg_price: z
      .number()
      .meta({ description: 'Средняя, сум (идёт в PI).', example: 10_500 }),
  })
  .meta({ id: 'AppRowBazaar' });

export const AppRowPromoSchema = z
  .object({
    type_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Механика промо.', example: null }),
    discount_percent: z
      .number()
      .nullable()
      .meta({ description: 'Скидка, %.', example: 20 }),
    until: z.iso
      .date()
      .nullable()
      .meta({ description: '«Акция до».', example: '2027-01-20' }),
    note: z
      .string()
      .nullable()
      .meta({ description: 'Заметка к акции.', example: null }),
    card_price: z.int().nullable().meta({
      description: 'Цена по карте магазина, сум (Q-44).',
      example: null,
    }),
  })
  .meta({ id: 'AppRowPromo' });

export const AppRowPhotoSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id фото.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    url: z.string().meta({
      description: 'Подписанная ссылка на фото.',
      example: PHOTO_URL_EXAMPLE,
    }),
    thumb_url: z.string().meta({
      description: 'Подписанная ссылка на превью.',
      example: THUMB_URL_EXAMPLE,
    }),
  })
  .meta({ id: 'AppRowPhoto' });

export type AppRowPhoto = z.infer<typeof AppRowPhotoSchema>;

export const ROW_DETAILS_VIEW_FIELDS = {
  photos: z.array(AppRowPhotoSchema).meta({
    description:
      'Фото, привязанные к строке (ссылки живут `PHOTO_LINK_TTL_SECONDS`).',
  }),
  analog: AppRowAnalogSchema.nullable().meta({
    description: 'Аналог вместо нашего SKU (`availability = analog`).',
  }),
  price_per_our_pack: z.number().nullable().meta({
    description:
      'Цена аналога в пересчёте на нашу фасовку, сум (с копейками): «900 г за 29 900 → 33 222,22 за 1 кг». `null` — не аналог или фасовки несравнимы.',
    example: null,
  }),
  bazaar: AppRowBazaarSchema.nullable().meta({
    description: 'Диапазон цен на базаре.',
  }),
  promo: AppRowPromoSchema.nullable().meta({
    description: 'Детали промо, если указаны.',
  }),
} as const;
