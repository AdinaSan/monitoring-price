import { z } from 'zod';

const OUR_STORE_ID_EXAMPLE = '0194a1b2-0000-7000-8000-0000000000e1';
const REGION_ID_EXAMPLE = '0194a1b2-0000-7000-8000-000000000002';

export const BasketRegionStoreSchema = z
  .object({
    region_id: z
      .uuid()
      .meta({ description: 'Id региона.', example: REGION_ID_EXAMPLE }),
    region_name_ru: z.string().meta({
      description: 'Название региона (RU).',
      example: 'Самаркандская область',
    }),
    region_name_uz: z.string().meta({
      description: 'Название региона (UZ, латиница).',
      example: 'Samarqand viloyati',
    }),
    region_name_en: z.string().meta({
      description: 'Название региона (EN).',
      example: 'Samarkand region',
    }),
    our_store: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id магазина.', example: OUR_STORE_ID_EXAMPLE }),
        code: z
          .string()
          .meta({ description: 'Код магазина.', example: 'K215' }),
        name: z.string().meta({
          description: 'Название магазина.',
          example: 'Korzinka Самарканд',
        }),
      })
      .meta({ description: 'Опорный магазин Korzinka в регионе.' }),
  })
  .meta({
    id: 'BasketRegionStore',
    description:
      'Опорный магазин Korzinka корзины в регионе: с его ценой сравниваются маркеты региона без парного зонального магазина.',
  });

export type BasketRegionStore = z.infer<typeof BasketRegionStoreSchema>;

export const BasketRegionStoreListSchema = z
  .object({
    items: z.array(BasketRegionStoreSchema).meta({
      description:
        'Регионы, где опорный магазин задан; в остальных — РЦ из корзины.',
    }),
  })
  .meta({ id: 'BasketRegionStoreList' });

export const SetRegionStoreRequestSchema = z
  .object({
    our_store_id: z.uuid().meta({
      description: 'Действующий магазин Korzinka в этом регионе.',
      example: OUR_STORE_ID_EXAMPLE,
    }),
  })
  .meta({ id: 'SetRegionStoreRequest' });

export type SetRegionStoreRequest = z.infer<typeof SetRegionStoreRequestSchema>;

export const RegionIdParamSchema = z
  .uuid()
  .meta({ description: 'Id региона.', example: REGION_ID_EXAMPLE });
