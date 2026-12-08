import { z } from 'zod';
import { SystemParameterKey, SystemParameterType } from '../../../common/enums';
import {
  ParameterFormat,
  ParameterGroup,
  ParameterUnit,
} from '../parameter-metadata.types';

const datetime = () => z.iso.datetime({ offset: true });

export const ParameterValueSchema = z
  .union([z.number(), z.boolean(), z.string()])
  .meta({
    id: 'ParameterValue',
    description:
      'Значение параметра; JSON-тип зависит от `value_type`: число — `integer`/`decimal`, `true`/`false` — `boolean`, строка — `string` и `time_of_day` (`HH:MM`).',
    example: 180,
  });

const ParameterLabelSchema = z
  .object({
    ru: z
      .string()
      .meta({ description: 'Русский.', example: 'Таймаут блокировки маркета' }),
    uz: z
      .string()
      .meta({ description: 'Узбекский.', example: 'Dökon bandligi taymauti' }),
    en: z
      .string()
      .meta({ description: 'Английский.', example: 'Store lock timeout' }),
  })
  .meta({
    id: 'ParameterLabel',
    description: 'Название параметра на трёх языках.',
  });

export const ParameterSchema = z
  .object({
    key: z.enum(SystemParameterKey).meta({
      description: 'Ключ параметра; единица измерения указана в ключе.',
      example: SystemParameterKey.LockTimeoutMinutes,
    }),
    group: z.enum(ParameterGroup).meta({
      id: 'ParameterGroup',
      description:
        'Раздел экрана: `tasks` — задания и блокировки, `access` — доступ и сессии, `index` — расчёт PI, `waves` — сроки волн, `notifications` — расписание уведомлений, `storage` — фото и выгрузки, `contacts` — контакт суперадмина.',
      example: ParameterGroup.Tasks,
    }),
    label: ParameterLabelSchema,
    description: z.string().meta({
      description:
        'Что делает параметр и откуда взято значение по умолчанию (ТЗ, решённые вопросы). Русский; переводы — `description_uz`, `description_en`.',
      example:
        'Через сколько минут без активности маркет автоматически освобождается.',
    }),
    description_uz: z.string().meta({
      description: 'Пояснение параметра на узбекском (новая латиница).',
      example:
        'Faollik bölmasa, dökon neça daqiqadan keyin avtomatik böşatiladi.',
    }),
    description_en: z.string().meta({
      description: 'Пояснение параметра на английском.',
      example:
        'After how many minutes of inactivity a store is released automatically.',
    }),
    value_type: z.enum(SystemParameterType).meta({
      id: 'SystemParameterType',
      description:
        'Тип значения: `integer`, `decimal`, `boolean`, `string`, `time_of_day` (`HH:MM`).',
      example: SystemParameterType.Integer,
    }),
    value: ParameterValueSchema,
    default_value: ParameterValueSchema.meta({
      description: 'Значение по умолчанию (из ТЗ или решённого вопроса).',
    }),
    is_default: z.boolean().meta({
      description: '`true` — действует значение по умолчанию.',
      example: true,
    }),
    unit: z.enum(ParameterUnit).nullable().meta({
      id: 'ParameterUnit',
      description:
        'Единица значения: `percent`, `seconds`, `minutes`, `hours`, `days`, `months`, `pixels`, `count`, `ratio`; `null` — безразмерное (флаг, время суток, строка).',
      example: ParameterUnit.Minutes,
    }),
    min: z.number().nullable().meta({
      description:
        'Минимально допустимое значение (включительно); `null` — без ограничения.',
      example: 5,
    }),
    max: z.number().nullable().meta({
      description:
        'Максимально допустимое значение (включительно); `null` — без ограничения.',
      example: 1440,
    }),
    format: z.enum(ParameterFormat).nullable().meta({
      id: 'ParameterFormat',
      description:
        'Формат строки: `email` или `phone` (E.164); пустая строка допустима всегда; `null` — без формата.',
      example: null,
    }),
    updated_at: datetime().nullable().meta({
      description: 'Когда значение менял суперадмин; `null` — не менялось.',
      example: null,
    }),
    updated_by: z
      .object({
        id: z.uuid().meta({
          description: 'Id сотрудника.',
          example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
        }),
        full_name: z
          .string()
          .meta({ description: 'ФИО.', example: 'Рустам Саидов' }),
      })
      .nullable()
      .meta({
        description:
          'Кто изменил значение; `null` — не менялось или изменил сид/система.',
      }),
  })
  .meta({
    id: 'SystemParameter',
    description: 'Параметр системы с описанием для экрана «Параметры».',
  });

export type SystemParameter = z.infer<typeof ParameterSchema>;

export const ParameterListSchema = z
  .object({
    items: z.array(ParameterSchema).meta({
      description:
        'Все параметры, сгруппированные по `group` в порядке показа экрана.',
    }),
  })
  .meta({ id: 'SystemParameterList', description: 'Параметры системы.' });

export const ParameterKeyParamSchema = z.enum(SystemParameterKey).meta({
  description: 'Ключ параметра из `GET /admin/params`.',
  example: SystemParameterKey.LockTimeoutMinutes,
});

export const UpdateParameterRequestSchema = z
  .object({
    value: ParameterValueSchema.meta({
      description:
        'Новое значение: тип должен совпадать с `value_type`, число — в пределах `min`–`max`, строка — в нужном формате.',
      example: 120,
    }),
  })
  .meta({
    id: 'UpdateParameterRequest',
    description: 'Новое значение параметра.',
  });

export type UpdateParameterRequest = z.infer<
  typeof UpdateParameterRequestSchema
>;

export const PARAMETER_EXAMPLE: SystemParameter = {
  key: SystemParameterKey.LockTimeoutMinutes,
  group: ParameterGroup.Tasks,
  label: {
    ru: 'Таймаут блокировки маркета',
    uz: 'Dökon bandligi taymauti',
    en: 'Store lock timeout',
  },
  description:
    'Через сколько минут без активности маркет автоматически освобождается (ТЗ §5, §7: 3 часа).',
  description_uz:
    'Faollik bölmasa, dökon neça daqiqadan keyin avtomatik böşatiladi (TZ §5, §7: 3 soat).',
  description_en:
    'After how many minutes of inactivity a store is released automatically (spec §5, §7: 3 hours).',
  value_type: SystemParameterType.Integer,
  value: 120,
  default_value: 180,
  is_default: false,
  unit: ParameterUnit.Minutes,
  min: 5,
  max: 1440,
  format: null,
  updated_at: '2026-12-06T09:00:00.000Z',
  updated_by: {
    id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    full_name: 'Рустам Саидов',
  },
};
