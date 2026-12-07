import { z } from 'zod';
import {
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { RowStatus } from '../../../common/enums';
import {
  BasketRefSchema,
  PersonRefSchema,
  StoreRefSchema,
} from '../../dashboard/dto/dashboard-common.dto';
import { PHOTO_THUMBNAIL_PX } from '../../photos/photo-processing';
import { RegionFilterField } from '../../wave-weeks/dto/wave-week.dto';

const datetime = () => z.iso.datetime({ offset: true });

export const PHOTO_FEED_EXAMPLE = {
  photoId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f6a01',
  skuId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f6b02',
  waveId: '019a8d2e-4c10-7f00-8000-000000000051',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c20',
  url: '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f6a01/full?exp=1765800000&sig=Qk9…',
  thumbUrl:
    '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f6a01/thumb?exp=1765800000&sig=dGh…',
} as const;

export const PhotoFeedQuerySchema = PaginationQuerySchema.extend({
  wave_id: z.uuid().optional().meta({
    description: 'Волна (одна корзина). Не задана — все волны.',
    example: PHOTO_FEED_EXAMPLE.waveId,
  }),
  ...RegionFilterField,
  store_id: z.uuid().optional().meta({
    description: 'Маркет конкурента.',
    example: PHOTO_FEED_EXAMPLE.storeId,
  }),
  basket_id: z.uuid().optional().meta({ description: 'Корзина.' }),
  sku_id: z.uuid().optional().meta({
    description: 'SKU: фото, привязанные к строке этого SKU.',
    example: PHOTO_FEED_EXAMPLE.skuId,
  }),
  operator_id: z
    .uuid()
    .optional()
    .meta({ description: 'Оператор, снявший фото.' }),
});

export type PhotoFeedQuery = z.infer<typeof PhotoFeedQuerySchema>;

export const PhotoFileSchema = z
  .object({
    url: z.string().meta({
      description:
        'Оригинал по подписанной ссылке (без сессии, срок — `PHOTO_LINK_TTL_SECONDS`): открывается по клику.',
      example: PHOTO_FEED_EXAMPLE.url,
    }),
    thumb_url: z.string().meta({
      description: `Превью до ${String(PHOTO_THUMBNAIL_PX)} px по большей стороне — для сетки.`,
      example: PHOTO_FEED_EXAMPLE.thumbUrl,
    }),
    taken_at: datetime().nullable().meta({
      description:
        'Когда снято на телефоне; `null` — неизвестно (тогда показывайте `uploaded_at`).',
      example: '2026-12-15T07:31:00.000Z',
    }),
    uploaded_at: datetime().meta({
      description:
        'Когда фото дошло до сервера (при офлайне может быть позже съёмки).',
      example: '2026-12-15T07:31:05.000Z',
    }),
    operator: PersonRefSchema,
  })
  .meta({ id: 'PhotoFile', description: 'Файл фото и кто его снял.' });

export const PhotoRowSchema = z
  .object({
    row_id: z.uuid().meta({
      description: 'Строка задания.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    sku: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id SKU.', example: PHOTO_FEED_EXAMPLE.skuId }),
        code: z
          .string()
          .meta({ description: 'Код SAP.', example: '101010102-00005' }),
        name: z.string().meta({
          description: 'Название.',
          example: 'Масло подсолнечное 1 л',
        }),
      })
      .meta({ description: 'SKU.' }),
    status: z.enum(RowStatus).meta({
      description: 'Статус строки.',
      example: RowStatus.Entered,
    }),
    shelf_price: z.int().positive().nullable().meta({
      description: 'Цена на полке, сум за упаковку; `null` — не указана.',
      example: 16_500,
    }),
    regular_price: z.int().positive().nullable().meta({
      description: 'Регулярная цена без акции, сум; `null` — не указана.',
      example: null,
    }),
    is_promo: z.boolean().meta({
      description: 'Промо (жёлтая полоса на ценнике).',
      example: false,
    }),
  })
  .meta({ id: 'PhotoRow', description: 'Строка, к которой привязано фото.' });

export const PhotoFeedItemSchema = PhotoFileSchema.extend({
  id: z
    .uuid()
    .meta({ description: 'Id фото.', example: PHOTO_FEED_EXAMPLE.photoId }),
  task_id: z.uuid().meta({
    description: 'Задание (маркет × корзина).',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
  }),
  region_id: z.uuid().meta({
    description: 'Регион маркета.',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
  }),
  store: StoreRefSchema,
  basket: BasketRefSchema,
  wave: z
    .object({
      id: z.uuid().meta({
        description: 'Id волны.',
        example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
      }),
      iso_year: z.int().meta({ description: 'ISO-год.', example: 2026 }),
      number: z.int().meta({ description: 'Номер волны.', example: 51 }),
    })
    .meta({ description: 'Волна.' }),
  rows: z.array(PhotoRowSchema).meta({
    description:
      'Строки, к которым привязано фото (обычно одна; фото полки — несколько), по названию SKU. Пусто — фото ещё не привязано.',
  }),
}).meta({ id: 'PhotoFeedItem', description: 'Фото в ленте.' });

export type PhotoFeedItem = z.infer<typeof PhotoFeedItemSchema>;

export const PhotoFeedPageSchema = paginatedResponseSchema(
  PhotoFeedItemSchema,
  'PhotoFeedPage',
);
