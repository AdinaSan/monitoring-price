import { z } from 'zod';

const EXAMPLE_ID = '0194a1b2-0000-7000-8000-0000000000f1';

export const HistoryWaveIdParamSchema = z.uuid().meta({
  description: 'Id прошлой волны (из `GET /admin/history-waves`).',
  example: EXAMPLE_ID,
});

export const HistoryWaveQuerySchema = z.object({
  basket_id: z.uuid().optional().meta({
    description: 'Только эта корзина.',
    example: '0194a1b2-0000-7000-8000-0000000000b1',
  }),
  region_id: z.uuid().optional().meta({
    description: 'Только этот регион (из своих; чужой — 403).',
    example: '0194a1b2-0000-7000-8000-0000000000d1',
  }),
});

export type HistoryWaveQuery = z.infer<typeof HistoryWaveQuerySchema>;

export const HistoryWaveSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id прошлой волны.', example: EXAMPLE_ID }),
    basket_id: z.uuid().meta({
      description: 'Корзина.',
      example: '0194a1b2-0000-7000-8000-0000000000b1',
    }),
    region_id: z.uuid().meta({
      description: 'Регион цен файла.',
      example: '0194a1b2-0000-7000-8000-0000000000d1',
    }),
    iso_year: z.int().meta({ description: 'ISO-год недели.', example: 2026 }),
    number: z
      .int()
      .meta({ description: 'Номер волны (ISO-неделя).', example: 45 }),
    starts_at: z.iso.datetime({ offset: true }).meta({
      description: 'Начало дня даты волны (Asia/Tashkent).',
      example: '2026-11-02T00:00:00+05:00',
    }),
    file_name: z.string().meta({
      description: 'Файл, из которого загружена.',
      example: 'KVI 02.11.2026.xlsx',
    }),
    created_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда загружена.',
      example: '2026-12-08T10:15:00+05:00',
    }),
  })
  .meta({
    id: 'HistoryWave',
    description:
      'Прошлая волна, загруженная из Excel (закрыта, в сбор не идёт).',
  });

export type HistoryWaveDto = z.infer<typeof HistoryWaveSchema>;

export const HistoryWaveListSchema = z
  .object({
    items: z
      .array(HistoryWaveSchema)
      .meta({ description: 'Прошлые волны, новые сверху.' }),
  })
  .meta({ id: 'HistoryWaveList', description: 'Загруженные прошлые волны.' });
