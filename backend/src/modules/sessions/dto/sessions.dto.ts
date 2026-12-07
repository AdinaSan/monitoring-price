import { z } from 'zod';

const datetime = () => z.iso.datetime({ offset: true });

export const SESSION_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a10';

export const SessionSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id сеанса.', example: SESSION_ID_EXAMPLE }),
    current: z.boolean().meta({
      description: '`true` — сеанс, из которого сделан запрос («Этот сеанс»).',
      example: true,
    }),
    browser: z.string().nullable().meta({
      description:
        'Браузер, определённый по User-Agent; `null` — не распознан.',
      example: 'Chrome',
    }),
    os: z.string().nullable().meta({
      description:
        'Операционная система по User-Agent; `null` — не распознана.',
      example: 'macOS',
    }),
    user_agent: z.string().nullable().meta({
      description: 'User-Agent целиком (до 512 символов).',
      example:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    }),
    ip: z
      .string()
      .nullable()
      .meta({ description: 'IP при входе.', example: '10.0.0.15' }),
    remember: z.boolean().meta({
      description: 'Вход с «Запомнить меня» (длинный срок сессии).',
      example: false,
    }),
    created_at: datetime().meta({
      description: 'Когда выполнен вход.',
      example: '2026-12-06T04:21:00.000Z',
    }),
    last_seen_at: datetime().meta({
      description: 'Последняя активность (обновляется не чаще раза в минуту).',
      example: '2026-12-06T09:40:00.000Z',
    }),
    expires_at: datetime().meta({
      description: 'Когда сеанс истечёт без активности.',
      example: '2026-12-06T21:40:00.000Z',
    }),
  })
  .meta({ id: 'Session', description: 'Активный сеанс админки.' });

export type SessionView = z.infer<typeof SessionSchema>;

export const SessionListResponseSchema = z
  .object({
    items: z.array(SessionSchema).meta({
      description: 'Действующие сеансы, последние активные — первыми.',
    }),
  })
  .meta({
    id: 'SessionListResponse',
    description: 'Активные сеансы текущего пользователя.',
  });

export type SessionListResponse = z.infer<typeof SessionListResponseSchema>;

export const RevokeSessionsResponseSchema = z
  .object({
    revoked_count: z.int().min(0).meta({
      description: 'Сколько сеансов завершено.',
      example: 2,
    }),
  })
  .meta({
    id: 'RevokeSessionsResponse',
    description: 'Итог завершения сеансов.',
  });

export type RevokeSessionsResponse = z.infer<
  typeof RevokeSessionsResponseSchema
>;

export const SessionIdParamSchema = z.uuid().meta({
  description: 'Id сеанса из `GET /admin/me/sessions`.',
  example: SESSION_ID_EXAMPLE,
});
