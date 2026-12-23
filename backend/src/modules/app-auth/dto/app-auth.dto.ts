import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import { REGION_EXAMPLE, RegionSchema } from '../../regions/dto/region.dto';

/** Максимальная длина сырой строки initData (контракт app-auth.md). */
export const INIT_DATA_MAX_LENGTH = 4096;

export const TelegramAuthRequestSchema = z
  .object({
    init_data: z
      .string()
      .min(1)
      .max(INIT_DATA_MAX_LENGTH)
      .meta({
        description: `Сырая строка \`Telegram.WebApp.initData\` без изменений (до ${INIT_DATA_MAX_LENGTH} символов). Не логируется.`,
        example:
          'query_id=AAHdF6IQAAAAAN0XohDhrOrc&user=%7B%22id%22%3A123456789%2C%22first_name%22%3A%22Dilnoza%22%7D&auth_date=1767600000&hash=c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2',
      }),
  })
  .meta({
    id: 'TelegramAuthRequest',
    description: 'initData из Telegram для входа в Mini App.',
  });

export type TelegramAuthRequest = z.infer<typeof TelegramAuthRequestSchema>;

export const AppOperatorSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id оператора.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Дилноза Юсупова' }),
    language: z.enum(Locale).nullable().meta({
      description:
        'Язык интерфейса и уведомлений бота. Сохраняется при активации приглашения (язык из бота) и через `PUT /app/me/language`; `null` — ещё не выбран (тогда Mini App берёт язык Telegram и сохраняет выбор).',
      example: Locale.Uz,
    }),
    regions: z.array(RegionSchema).meta({
      description:
        'Действующие регионы оператора (один или несколько), в порядке справочника.',
    }),
  })
  .meta({
    id: 'AppOperator',
    description:
      'Оператор, вошедший в Mini App. Без закупочной цены, оборота и данных других операторов.',
  });

export type AppOperator = z.infer<typeof AppOperatorSchema>;

export const AppSessionSchema = z
  .object({
    token: z.string().meta({
      description:
        'Токен сессии для заголовка `Authorization: Bearer <token>`. Держите в памяти, не в localStorage; на сервере хранится только его SHA-256.',
      example: 'pm_app_8f3cQm1u0N4tVx7Zk2Lr9Wb5Hc3Yd6Ea1Jf8Gp0Ks4M',
    }),
    expires_at: z.iso.datetime({ offset: true }).meta({
      description:
        'Когда сессия истечёт (параметр `app_session_ttl_hours`, без продления активностью). После — 401 `SESSION_EXPIRED` и тихий повторный вход с текущим initData.',
      example: '2027-01-12T17:15:00.000Z',
    }),
    operator: AppOperatorSchema,
  })
  .meta({ id: 'AppSession', description: 'Сессия Mini App после входа.' });

export type AppSession = z.infer<typeof AppSessionSchema>;

export const UpdateAppLanguageRequestSchema = z
  .object({
    language: z.enum(Locale).meta({
      description: 'Новый язык: `ru`, `uz` или `en`.',
      example: Locale.Uz,
    }),
  })
  .meta({
    id: 'UpdateAppLanguageRequest',
    description: 'Язык оператора (тот же язык бот использует в уведомлениях).',
  });

export type UpdateAppLanguageRequest = z.infer<
  typeof UpdateAppLanguageRequestSchema
>;

export const APP_OPERATOR_EXAMPLE: AppOperator = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  full_name: 'Дилноза Юсупова',
  language: Locale.Uz,
  regions: [{ ...REGION_EXAMPLE }],
};

export const APP_SESSION_EXAMPLE: AppSession = {
  token: 'pm_app_8f3cQm1u0N4tVx7Zk2Lr9Wb5Hc3Yd6Ea1Jf8Gp0Ks4M',
  expires_at: '2027-01-12T17:15:00.000Z',
  operator: APP_OPERATOR_EXAMPLE,
};
