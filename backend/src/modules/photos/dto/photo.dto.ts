import { z } from 'zod';

/** Примеры подписанных ссылок для Swagger. */
export const PHOTO_URL_EXAMPLE =
  '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01/original?exp=1765090800&sig=3f9a…';
export const THUMB_URL_EXAMPLE =
  '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01/thumb?exp=1765090800&sig=7c2b…';

/** Сколько строк можно отметить на одном фото (полка с несколькими ценниками). */
export const PHOTO_MAX_ROWS = 50;
const ROW_IDS_SEPARATOR = ',';

/** Поля формы `POST /app/photos` (multipart: `file` + поля ниже). */
export const PhotoUploadFormSchema = z.object({
  client_photo_id: z.uuid().meta({
    description:
      'Id фото на телефоне: повторная отправка (офлайн-очередь) с тем же id не создаёт дубль, а возвращает уже загруженное фото.',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f6a01',
  }),
  row_ids: z
    .string()
    .transform((value) =>
      value
        .split(ROW_IDS_SEPARATOR)
        .map((item) => item.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.uuid()).min(1).max(PHOTO_MAX_ROWS))
    .meta({
      description: `Строки, к которым относится фото (SKU на снимке), через запятую; до ${String(PHOTO_MAX_ROWS)}.`,
      example:
        '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b20,0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b21',
    }),
  taken_at: z.iso.datetime({ offset: true }).optional().meta({
    description:
      'Когда снято на телефоне (при офлайне раньше загрузки), ISO 8601.',
    example: '2027-01-12T10:05:00+05:00',
  }),
});

export type PhotoUploadForm = z.infer<typeof PhotoUploadFormSchema>;

export const PhotoSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id фото.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    client_photo_id: z.uuid().nullable().meta({
      description: 'Id фото на телефоне; null — загружено без него.',
      example: null,
    }),
    row_ids: z
      .array(z.uuid())
      .meta({ description: 'Строки, к которым привязано фото.' }),
    url: z.string().meta({
      description:
        'Подписанная ссылка на фото (живёт `PHOTO_LINK_TTL_SECONDS`).',
      example: PHOTO_URL_EXAMPLE,
    }),
    thumb_url: z.string().meta({
      description: 'Подписанная ссылка на превью.',
      example: THUMB_URL_EXAMPLE,
    }),
    width: z.int().nullable().meta({
      description: 'Ширина, пикселей; null — неизвестна.',
      example: 1600,
    }),
    height: z.int().nullable().meta({
      description: 'Высота, пикселей; null — неизвестна.',
      example: 1200,
    }),
    taken_at: z.string().nullable().meta({
      description:
        'Когда снято (по данным камеры), ISO 8601; null — неизвестно.',
      example: '2026-12-07T10:15:00+05:00',
    }),
  })
  .meta({ id: 'Photo', description: 'Фото ценника или полки.' });

export type PhotoView = z.infer<typeof PhotoSchema>;
