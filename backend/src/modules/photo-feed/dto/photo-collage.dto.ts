import { z } from 'zod';
import {
  countOf,
  MetricValueSchema,
  StoreRefSchema,
} from '../../dashboard/dto/dashboard-common.dto';
import {
  RegionFilterField,
  WeekWaveSchema,
} from '../../wave-weeks/dto/wave-week.dto';
import {
  PHOTO_FEED_EXAMPLE,
  PhotoFileSchema,
  PhotoRowSchema,
} from './photo-feed.dto';

export const PhotoCollageQuerySchema = z.object({
  sku_id: z.uuid().meta({
    description: 'SKU коллажа.',
    example: PHOTO_FEED_EXAMPLE.skuId,
  }),
  wave_id: z.uuid().meta({
    description:
      'Волна (корзина × неделя). Нет такой — 404; у волны нет заданий в своих регионах — 403 `FORBIDDEN`.',
    example: PHOTO_FEED_EXAMPLE.waveId,
  }),
  ...RegionFilterField,
});

export type PhotoCollageQuery = z.infer<typeof PhotoCollageQuerySchema>;

export const CollagePhotoSchema = PhotoFileSchema.extend({
  id: z
    .uuid()
    .meta({ description: 'Id фото.', example: PHOTO_FEED_EXAMPLE.photoId }),
}).meta({ id: 'CollagePhoto', description: 'Фото в коллаже.' });

export const CollageStoreSchema = z
  .object({
    store: StoreRefSchema,
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    task_id: z.uuid().meta({
      description: 'Задание (маркет × корзина).',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    row: PhotoRowSchema.omit({ sku: true })
      .extend({
        competitor_price: z.number().nullable().meta({
          description:
            'Цена для расчётов, сум за нашу упаковку: как в PI — аналог пересчитан на нашу фасовку, базар — средняя диапазона, промо — по правилу типа промо; `null` — цены нет.',
          example: 16_500,
        }),
        deviation_from_median_percent: z.number().nullable().meta({
          description:
            'Отклонение `competitor_price` от медианы, % с одним знаком («+12 % к медиане»); `null` — медианы или цены нет.',
          example: -10.8,
        }),
      })
      .meta({
        description:
          'Строка этого маркета: статус, цены и отклонение от медианы.',
      }),
    photos: z.array(CollagePhotoSchema).min(1).meta({
      description: 'Фото этой строки, новые первыми.',
    }),
  })
  .meta({
    id: 'CollageStore',
    description: 'Маркет в коллаже: строка SKU и её фото.',
  });

export const PhotoCollageSchema = z
  .object({
    sku: PhotoRowSchema.shape.sku,
    wave: WeekWaveSchema.extend({
      iso_year: z.int().meta({ description: 'ISO-год.', example: 2026 }),
      number: z.int().meta({ description: 'Номер волны.', example: 51 }),
    }).meta({ description: 'Волна коллажа.' }),
    photos: countOf('Фото в коллаже: «7 фото».', 7),
    stores: countOf('Маркетов с фото: «из 7 маркетов».', 7),
    regions: countOf('Регионов с фото: «3 региона».', 3),
    min_price: MetricValueSchema.nullable().meta({
      description:
        'Метрика `min_price` справочника по ценам SKU во всех видимых маркетах волны (с фото и без); `null` — метрики нет.',
    }),
    median_price: MetricValueSchema.nullable().meta({
      description:
        'Метрика `market_median` справочника (по умолчанию — медиана от 3 цен, Q-41) по тем же ценам; `value = null` — цен меньше порога.',
    }),
    max_price: MetricValueSchema.nullable().meta({
      description: 'Метрика `max_price` справочника по тем же ценам.',
    }),
    items: z.array(CollageStoreSchema).meta({
      description: 'Маркеты с фото этого SKU — по сети и названию.',
    }),
  })
  .meta({
    id: 'PhotoCollage',
    description:
      'Коллаж по SKU: фото одного SKU во всех маркетах волны, сгруппированные по маркету.',
  });

export type PhotoCollage = z.infer<typeof PhotoCollageSchema>;
export type CollageStore = z.infer<typeof CollageStoreSchema>;
