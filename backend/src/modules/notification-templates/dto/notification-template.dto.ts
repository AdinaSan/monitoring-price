import { z } from 'zod';
import { NotificationChannel, NotificationEvent } from '../../../common/enums';

/** Лимит текста сообщения Telegram, символов. */
export const TELEGRAM_MESSAGE_MAX_LENGTH = 4096;
/** Тема письма, символов. */
export const EMAIL_SUBJECT_MAX_LENGTH = 200;
/** Подпись кнопки, символов: длиннее Telegram обрезает на телефоне. */
export const BUTTON_TEXT_MAX_LENGTH = 64;

const text = (max: number) => z.string().trim().min(1).max(max);

export const LocalizedTextSchema = z
  .object({
    ru: text(TELEGRAM_MESSAGE_MAX_LENGTH).meta({
      description: 'Русский.',
      example: 'Новое задание: {{store}}',
    }),
    uz: text(TELEGRAM_MESSAGE_MAX_LENGTH).meta({
      description: 'Узбекский (латиница, новый алфавит).',
      example: 'Yangi topşiriq: {{store}}',
    }),
    en: text(TELEGRAM_MESSAGE_MAX_LENGTH).meta({
      description: 'Английский.',
      example: 'New task: {{store}}',
    }),
  })
  .meta({ id: 'LocalizedText' });

const BODY_EXAMPLE = {
  ru: 'Вернули на доработку {{rows}} в «{{store}}».\n{{details}}',
  uz: '«{{store}}»da {{rows}} qayta işlaşga qaytarildi.\n{{details}}',
  en: '{{rows}} in “{{store}}” returned for rework.\n{{details}}',
};
const BUTTON_EXAMPLE = { ru: 'Открыть', uz: 'Oçiş', en: 'Open' };

export const NotificationTemplateSchema = z
  .object({
    event: z.enum(NotificationEvent).meta({
      description:
        'Событие. Почта (офису): `rows_pending_review` — сводка «ждут проверки» в `review_digest_email_time`; `wave_collected` — волна в регионе собрана; `export_ready` — выгрузка готова; `operator_login_denied` — номер оператора не совпал с приглашением. Telegram (оператору): `invite` — текст приглашения, которым менеджер делится ссылкой; `new_task` — новое задание; `lock_expiry_reminder` — напоминание до автоосвобождения маркета; `collection_summary` — итог сбора; `collection_auto_finished` — сбор завершён по сроку волны; `thanks_digest` — сводка благодарностей в 19:00; `row_returned` — строки возвращены на доработку.',
      example: NotificationEvent.RowReturned,
    }),
    channel: z.enum(NotificationChannel).meta({
      description: 'Канал: `telegram` — оператору; `email` — офису.',
      example: NotificationChannel.Telegram,
    }),
    is_enabled: z.boolean().meta({
      description: 'Уведомление отправляется. Выключенное бот не шлёт.',
      example: true,
    }),
    can_disable: z.boolean().meta({
      description: 'Можно ли выключить (`invite` — нельзя).',
      example: true,
    }),
    is_customized: z.boolean().meta({
      description: 'Текст или кнопка изменены офисом (не по умолчанию).',
      example: false,
    }),
    variables: z.array(z.string()).meta({
      description:
        'Переменные `{{name}}`, доступные в тексте и кнопке. Числа с существительным бот подставляет в нужной форме: `rows` → «2 строки», `idle` → «почти 3 часа».',
      example: ['store', 'rows', 'details'],
    }),
    subject: LocalizedTextSchema.nullable().meta({
      description: 'Тема письма на 3 языках; null — Telegram (темы нет).',
      example: null,
    }),
    body: LocalizedTextSchema.meta({
      description: 'Текст сообщения на 3 языках (действующий).',
      example: BODY_EXAMPLE,
    }),
    button: LocalizedTextSchema.nullable().meta({
      description:
        'Подпись кнопки под сообщением; null — у события нет кнопки.',
      example: BUTTON_EXAMPLE,
    }),
    updated_at: z.iso.datetime({ offset: true }).nullable().meta({
      description: 'Когда офис последний раз менял шаблон; null — не менял.',
      example: null,
    }),
  })
  .meta({ id: 'NotificationTemplate', description: 'Шаблон уведомления.' });

export type NotificationTemplate = z.infer<typeof NotificationTemplateSchema>;

export const NotificationTemplateListSchema = z
  .object({
    items: z
      .array(NotificationTemplateSchema)
      .meta({ description: 'Шаблоны канала в порядке показа.' }),
  })
  .meta({ id: 'NotificationTemplateList' });

export const TemplateChannelQuerySchema = z.object({
  channel: z
    .enum(NotificationChannel)
    .default(NotificationChannel.Telegram)
    .meta({
      description: 'Канал; по умолчанию `telegram`.',
    }),
});

export const TemplateKeyParamsSchema = z.object({
  channel: z.enum(NotificationChannel),
  event: z.enum(NotificationEvent),
});

export type TemplateKey = z.infer<typeof TemplateKeyParamsSchema>;

export const UpdateNotificationTemplateSchema = z
  .object({
    is_enabled: z.boolean().optional().meta({
      description: 'Включить или выключить уведомление.',
      example: false,
    }),
    subject: z
      .object({
        ru: text(EMAIL_SUBJECT_MAX_LENGTH).meta({
          description: 'Тема (RU).',
          example: 'Ждут проверки: {{rows}}',
        }),
        uz: text(EMAIL_SUBJECT_MAX_LENGTH).meta({
          description: 'Тема (UZ).',
          example: 'Tekşiruv: {{rows}}',
        }),
        en: text(EMAIL_SUBJECT_MAX_LENGTH).meta({
          description: 'Тема (EN).',
          example: 'Awaiting review: {{rows}}',
        }),
      })
      .optional()
      .meta({
        description: `Новая тема письма, до ${String(EMAIL_SUBJECT_MAX_LENGTH)} символов; только для канала \`email\`.`,
        example: {
          ru: 'Ждут проверки: {{rows}}',
          uz: 'Tekşiruv: {{rows}}',
          en: 'Awaiting review: {{rows}}',
        },
      }),
    body: LocalizedTextSchema.optional().meta({
      description: `Новый текст на 3 языках, до ${String(TELEGRAM_MESSAGE_MAX_LENGTH)} символов; только переменные из \`variables\`.`,
      example: BODY_EXAMPLE,
    }),
    button: z
      .object({
        ru: text(BUTTON_TEXT_MAX_LENGTH).meta({
          description: 'Кнопка (RU).',
          example: 'Открыть',
        }),
        uz: text(BUTTON_TEXT_MAX_LENGTH).meta({
          description: 'Кнопка (UZ).',
          example: 'Oçiş',
        }),
        en: text(BUTTON_TEXT_MAX_LENGTH).meta({
          description: 'Кнопка (EN).',
          example: 'Open',
        }),
      })
      .optional()
      .meta({
        description: `Новая подпись кнопки, до ${String(BUTTON_TEXT_MAX_LENGTH)} символов; только для событий с кнопкой.`,
        example: BUTTON_EXAMPLE,
      }),
  })
  .refine((value) => Object.keys(value).length > 0, {
    error: 'Nothing to update',
  })
  .meta({ id: 'UpdateNotificationTemplate' });

export type UpdateNotificationTemplate = z.infer<
  typeof UpdateNotificationTemplateSchema
>;

export const BotTemplatesSchema = z
  .object({
    version: z.string().meta({
      description: 'Отпечаток набора шаблонов: изменился — бот обновляет кэш.',
      example: 'b5f0c3e1a9d2',
    }),
    items: z
      .array(
        NotificationTemplateSchema.pick({
          event: true,
          is_enabled: true,
          variables: true,
          body: true,
          button: true,
        }),
      )
      .meta({ description: 'Действующие шаблоны Telegram.' }),
  })
  .meta({ id: 'BotNotificationTemplates' });

export type BotTemplates = z.infer<typeof BotTemplatesSchema>;
