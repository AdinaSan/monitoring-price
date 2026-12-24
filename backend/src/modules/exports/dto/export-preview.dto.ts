import { z } from 'zod';

export const ExportPreviewQuerySchema = z.object({
  wave_id: z.uuid().meta({
    description: 'Сбор, который собираются выгрузить.',
    example: '019a8d2e-4c10-7f00-8000-000000000049',
  }),
  region_id: z.uuid().optional().meta({
    description: 'Только этот регион. Не передан — все свои регионы.',
    example: '0194a1b2-7c3d-7e8f-9a0b-000000000101',
  }),
});

export type ExportPreviewQuery = z.infer<typeof ExportPreviewQuerySchema>;

export const ExportPreviewSchema = z
  .object({
    markets_total: z.int().min(0).meta({
      description: 'Сколько маркетов в сборе в выбранных регионах.',
      example: 12,
    }),
    markets_approved: z.int().min(0).meta({
      description:
        'Из них утверждено — попадут в файл «только утверждённые». 0 — такой файл был бы пустым.',
      example: 7,
    }),
    markets_with_prices: z.int().min(0).meta({
      description:
        'Маркеты, где оператор отметил хотя бы один товар, — попадут в черновик. 0 — черновик был бы пустым.',
      example: 10,
    }),
    temporary_link_ttl_days: z.int().min(1).meta({
      description:
        'Сколько дней живут временные ссылки на фото (параметр `export_temporary_link_ttl_days`).',
      example: 30,
    }),
  })
  .meta({
    id: 'ExportPreview',
    description: 'Что попадёт в выгрузку: маркеты сбора и срок ссылок.',
  });

export type ExportPreviewDto = z.infer<typeof ExportPreviewSchema>;
