import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import { InvitationStatus, UserStatus } from '../../../common/enums';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import { RegionSchema } from '../../regions/dto/region.dto';
import { OperatorAccess } from '../operator-access.enum';

const datetime = () => z.iso.datetime({ offset: true });

export const OperatorStatusSchema = z.enum(UserStatus).meta({
  description:
    '`invited` — приглашён, ещё не вошёл через бота; `active` — Telegram привязан, работает; `disabled` — отвязан офисом: бот и Mini App закрыты, данные сохранены (вкладка «Архив»).',
  example: UserStatus.Active,
});

export const OperatorInvitationSummarySchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id приглашения.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    }),
    status: z.enum(InvitationStatus).meta({
      description:
        'Действительное состояние ссылки: `active` — действует; `used` — по ней вошли; `revoked` — погашена перевыпуском, отзывом, отвязкой или после «номер не совпал»; `expired` — истёк срок (`invitation_ttl_hours`).',
      example: InvitationStatus.Active,
    }),
    created_at: datetime().meta({
      description: 'Когда выдана.',
      example: '2026-11-01T13:30:00.000Z',
    }),
    expires_at: datetime().meta({
      description: 'До какого момента действует («Ссылка действует до 5 ноя»).',
      example: '2026-11-04T13:30:00.000Z',
    }),
    used_at: datetime().nullable().meta({
      description: 'Когда оператор вошёл по ссылке; `null` — не использована.',
      example: null,
    }),
  })
  .meta({
    id: 'OperatorInvitationSummary',
    description:
      'Последнее приглашение оператора. Самой ссылки здесь нет: токен хранится только как хеш, ссылка показывается один раз — в ответе создания, перевыпуска или восстановления.',
  });

export const OperatorSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id оператора.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Дилноза Юсупова' }),
    phone: z.string().meta({
      description:
        'Телефон в E.164 — с ним сверяется номер из Telegram при входе по приглашению.',
      example: '+998901234567',
    }),
    regions: z.array(RegionSchema).meta({
      description:
        'Действующие регионы, где работает оператор: один или несколько (при `all_regions` — все). Пусто, только если все его регионы в архиве — назначьте новый.',
    }),
    all_regions: z.boolean().meta({
      description:
        'Оператор работает во всех регионах, включая добавленные позже.',
      example: false,
    }),
    language: z.enum(Locale).meta({
      description:
        'Язык бота и Mini App. До активации — `ru`; при активации берётся из бота, дальше оператор меняет его сам.',
      example: Locale.Uz,
    }),
    status: OperatorStatusSchema,
    access: z.enum(OperatorAccess).meta({
      description:
        'Колонка «Доступ»: `linked` — привязан к Telegram; `awaiting_activation` — ссылка действует, ждём входа; `no_invitation` — приглашён, но действующей ссылки нет (истекла, отозвана, номер не совпал) — нужен перевыпуск; `unlinked` — отвязан.',
      example: OperatorAccess.Linked,
    }),
    telegram_id: z.int().nullable().meta({
      description:
        'Привязанный Telegram-аккаунт; `null` — ещё не привязан (или отвязан и восстановлен).',
      example: 123456789,
    }),
    invitation: OperatorInvitationSummarySchema.nullable().meta({
      description: 'Последнее приглашение; `null` — приглашений не было.',
    }),
    last_login_at: datetime().nullable().meta({
      description: 'Последний вход в Mini App; `null` — не входил.',
      example: '2026-12-06T04:02:00.000Z',
    }),
    created_at: datetime().meta({
      description: 'Когда добавлен.',
      example: '2026-09-12T06:00:00.000Z',
    }),
    updated_at: datetime().meta({
      description: 'Когда изменён.',
      example: '2026-11-02T04:02:00.000Z',
    }),
  })
  .meta({
    id: 'Operator',
    description: 'Оператор (работает в боте и Mini App).',
  });

export type Operator = z.infer<typeof OperatorSchema>;
export type OperatorInvitationSummary = z.infer<
  typeof OperatorInvitationSummarySchema
>;

export const OperatorPageSchema = paginatedResponseSchema(
  OperatorSchema,
  'OperatorPage',
);

export const IssuedInvitationSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id приглашения.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    }),
    link: z.url().meta({
      description:
        'Ссылка-приглашение `https://t.me/<бот>?start=<токен>`: офис копирует её или отправляет кнопкой «Поделиться» (SMS нет, Q-12). **Показывается только в этом ответе** — получить её повторно нельзя (в БД только хеш токена), можно лишь перевыпустить. Одноразовая; перевыпуск гасит прежнюю.',
      example:
        'https://t.me/korzinka_prices_bot?start=k3J9xQ2mV8pLr4Tz7Nw1Bc6Hd0Fy5Gs2Ue9Ai3Ok8Ej',
    }),
    expires_at: datetime().meta({
      description: 'До какого момента действует ссылка.',
      example: '2026-11-04T13:30:00.000Z',
    }),
    ttl_hours: z.int().positive().meta({
      description: 'Срок действия, часов (параметр `invitation_ttl_hours`).',
      example: 72,
    }),
  })
  .meta({
    id: 'IssuedInvitation',
    description:
      'Новая ссылка-приглашение (единственный раз, когда видна сама ссылка).',
  });

export type IssuedInvitationView = z.infer<typeof IssuedInvitationSchema>;

export const OperatorWithInvitationSchema = z
  .object({
    operator: OperatorSchema,
    invitation: IssuedInvitationSchema,
  })
  .meta({
    id: 'OperatorWithInvitation',
    description: 'Оператор и только что выданная ссылка-приглашение.',
  });

export type OperatorWithInvitation = z.infer<
  typeof OperatorWithInvitationSchema
>;
