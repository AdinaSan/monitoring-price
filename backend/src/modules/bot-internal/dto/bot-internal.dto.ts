import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import {
  ActivationStatus,
  BotInvitationStatus,
  BotUserState,
} from '../bot-internal.enums';

/*
 * DTO внутреннего API бота: имена полей и значения enum — 1:1 с pydantic-моделями
 * bot/app/clients/models.py (тесты бота — потребительский контракт).
 */

/** Токен из `/start <token>` — тот же алфавит, что принимает бот. */
export const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Длина номера из контакта Telegram до нормализации. */
const PHONE_INPUT_MAX_LENGTH = 32;

export const InvitationTokenParamSchema = z
  .string()
  .regex(INVITATION_TOKEN_PATTERN)
  .meta({
    description: 'Токен из ссылки `/start <token>`: `[A-Za-z0-9_-]{1,64}`.',
    example: 'k3J9xQ2mV8pLr4Tz7Nw1Bc6Hd0Fy5Gs2Ue9Ai3Ok8Ej',
  });

export const TelegramIdSchema = z
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .meta({
    description: 'Id Telegram-аккаунта.',
    example: 123456789,
  });

export const TelegramIdParamSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .meta({ description: 'Id Telegram-аккаунта.', example: 123456789 });

const languageField = (description: string) =>
  z.enum(Locale).nullable().meta({ description, example: Locale.Ru });

const operatorNameField = (description: string) =>
  z.string().nullable().meta({ description, example: 'Дилноза Юсупова' });

export const InvitationCheckSchema = z
  .object({
    status: z.enum(BotInvitationStatus).meta({
      description:
        '`valid` — можно активировать; `expired` — ссылка больше не действует (истёк срок, перевыпущена, отозвана, номер не совпал, оператор отвязан); `used` — уже использована; `not_found` — такого токена нет (бот отвечает как постороннему).',
      example: BotInvitationStatus.Valid,
    }),
    operator_name: operatorNameField(
      'Имя оператора из приглашения; `null` для `not_found`.',
    ),
    ttl_hours: z.int().positive().nullable().meta({
      description:
        'Срок приглашения в часах (параметр `invitation_ttl_hours`) для текста «истёк срок (N ч)».',
      example: 72,
    }),
  })
  .meta({
    id: 'BotInvitationCheck',
    description: 'Проверка ссылки-приглашения.',
  });

export type InvitationCheck = z.infer<typeof InvitationCheckSchema>;

export const ActivationRequestSchema = z
  .object({
    token: InvitationTokenParamSchema,
    telegram_id: TelegramIdSchema,
    phone: z.string().min(1).max(PHONE_INPUT_MAX_LENGTH).meta({
      description:
        'Номер из контакта Telegram (бот присылает `+<цифры>`). Сверка с приглашением — после нормализации к E.164 на бэкенде.',
      example: '+998901234567',
    }),
    language: z.enum(Locale).meta({
      description:
        'Язык, на котором пользователь общается с ботом; сохраняется как язык оператора.',
      example: Locale.Ru,
    }),
  })
  .meta({
    id: 'BotActivationRequest',
    description: 'Активация оператора по ссылке и номеру.',
  });

export type ActivationRequest = z.infer<typeof ActivationRequestSchema>;

export const ActivationResultSchema = z
  .object({
    status: z.enum(ActivationStatus).meta({
      description:
        '`activated` — Telegram привязан, ссылка погашена, язык сохранён (повтор того же запроса — снова `activated`); `phone_mismatch` — номер не совпал: событие в журнал офиса, ссылка гаснет (параметр `invitation_revoke_on_phone_mismatch`); `invitation_expired` — ссылка не действует или не найдена; `invitation_used` — уже использована другим аккаунтом; `revoked` — доступ отключён офисом.',
      example: ActivationStatus.Activated,
    }),
    operator_name: operatorNameField(
      'Имя для приветствия; только для `activated`, иначе `null`.',
    ),
    wave: z.int().nullable().meta({
      description:
        'Номер текущей волны (ISO-неделя), `null` — волны нет; только для `activated`.',
      example: 45,
    }),
    language: languageField(
      'Сохранённый язык оператора; только для `activated`, иначе `null`.',
    ),
  })
  .meta({
    id: 'BotActivationResult',
    description: 'Итог активации (бизнес-исход, всегда 200).',
  });

export type ActivationResult = z.infer<typeof ActivationResultSchema>;

export const BotUserStatusSchema = z
  .object({
    telegram_id: TelegramIdSchema,
    state: z.enum(BotUserState).meta({
      description:
        '`active` — оператор привязан и активен; `revoked` — офис отключил доступ; `unknown` — аккаунт не известен системе (в том числе приглашённый, но ещё не активировавший).',
      example: BotUserState.Active,
    }),
    operator_name: operatorNameField('Имя оператора; `null` для `unknown`.'),
    language: languageField('Язык оператора; `null` для `unknown`.'),
  })
  .meta({ id: 'BotUserStatus', description: 'Статус Telegram-аккаунта.' });

export type BotUserStatus = z.infer<typeof BotUserStatusSchema>;

export const BotLanguageUpdateSchema = z
  .object({
    language: z
      .enum(Locale)
      .meta({ description: 'Язык: `ru`, `uz` или `en`.', example: Locale.Uz }),
  })
  .meta({
    id: 'BotLanguageUpdate',
    description: 'Сохранение языка пользователя.',
  });

export type BotLanguageUpdate = z.infer<typeof BotLanguageUpdateSchema>;
