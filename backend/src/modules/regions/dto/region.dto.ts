import { z } from 'zod';

export const REGION_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-000000000001',
  name_ru: 'г. Ташкент',
  name_uz: 'Toshkent sh.',
  name_en: 'Tashkent city',
} as const;

export const RegionSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id региона.', example: REGION_EXAMPLE.id }),
    name_ru: z.string().meta({
      description: 'Название на русском.',
      example: REGION_EXAMPLE.name_ru,
    }),
    name_uz: z.string().meta({
      description: 'Название на узбекском (латиница).',
      example: REGION_EXAMPLE.name_uz,
    }),
    name_en: z.string().meta({
      description: 'Название на английском.',
      example: REGION_EXAMPLE.name_en,
    }),
  })
  .meta({ id: 'Region', description: 'Регион Узбекистана (ISO 3166-2:UZ).' });

export type Region = z.infer<typeof RegionSchema>;

export const RegionListResponseSchema = z
  .object({
    items: z.array(RegionSchema).meta({
      description: 'Регионы в порядке показа (г. Ташкент первым).',
    }),
  })
  .meta({
    id: 'RegionListResponse',
    description: 'Регионы в зоне видимости пользователя.',
  });

export type RegionListResponse = z.infer<typeof RegionListResponseSchema>;

export const RegionIdParamSchema = z.uuid().meta({
  description: 'Id региона.',
  example: REGION_EXAMPLE.id,
});
