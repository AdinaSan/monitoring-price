import { z } from 'zod';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { UserStatus } from '../../../common/enums';
import { normalizePhone } from '../../../common/phone/phone';
import { REGION_EXAMPLE } from '../../regions/dto/region.dto';
import {
  FullNameSchema,
  RegionIdsSchema,
} from '../../users/dto/user-input.schemas';
import { USER_LIMITS } from '../../users/users.constants';
import { OperatorAccess } from '../operator-access.enum';

/** Длина ввода номера до нормализации: с пробелами, скобками и дефисами. */
const PHONE_INPUT_MAX_LENGTH = 32;

/** Разделитель списка статусов в query: `status=invited,active`. */
const LIST_SEPARATOR = ',';

const STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(UserStatus));

function isUserStatus(value: string): value is UserStatus {
  return STATUS_VALUES.has(value);
}

export const OperatorPhoneSchema = z
  .string()
  .max(PHONE_INPUT_MAX_LENGTH)
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (phone === null) {
      ctx.addIssue({ code: 'custom', message: 'Expected a phone number' });
      return z.NEVER;
    }
    return phone;
  })
  .meta({
    description:
      'Телефон оператора — с ним бот сверит номер из Telegram. Принимается в любом привычном виде (`+998 90 123-45-67`, `998901234567`, `90 123 45 67` — без кода страны считается узбекским) и сохраняется в E.164. Уникален среди операторов и сотрудников — иначе 409 `OPERATOR_PHONE_TAKEN` (`details.reason` — кто занял номер).',
    example: '+998 90 123 45 67',
  });

const OperatorFullNameSchema = FullNameSchema.meta({
  description: `ФИО оператора, до ${USER_LIMITS.FULL_NAME_MAX_LENGTH} символов.`,
  example: 'Дилноза Юсупова',
});

const OperatorRegionIdsSchema = RegionIdsSchema.meta({
  description:
    'Регионы оператора (id из `GET /admin/regions`), один или несколько: здесь ему можно назначать маркеты. Минимум один, если не включено `all_regions` (иначе 422). Менеджер добавляет и убирает только свои регионы (иначе 403 `FORBIDDEN`, `details.reason = region_not_allowed`).',
  example: [REGION_EXAMPLE.id],
});

const OperatorAllRegionsSchema = z.boolean().meta({
  description:
    'Работает во всех регионах, включая добавленные позже; `region_ids` тогда не нужен. Включить может только тот, кто сам видит все регионы (иначе 403).',
  example: false,
});

export const CreateOperatorRequestSchema = z
  .object({
    full_name: OperatorFullNameSchema,
    phone: OperatorPhoneSchema,
    region_ids: OperatorRegionIdsSchema.default([]),
    all_regions: OperatorAllRegionsSchema.default(false),
    restore_archived: z.boolean().default(false).meta({
      description:
        'Если номер у оператора из архива — вернуть его вместо отказа: та же запись (история и статистика сохраняются), имя и регионы — из запроса, новая ссылка. `false` — 409 `OPERATOR_PHONE_TAKEN` с `details.reason = archived_operator`, чтобы офис подтвердил возврат. Номер свободен — флаг ни на что не влияет.',
      example: false,
    }),
  })
  .meta({
    id: 'CreateOperatorRequest',
    description:
      'Новый оператор (или возврат из архива): статус `invited` и ссылка-приглашение.',
  });

export type CreateOperatorRequest = z.infer<typeof CreateOperatorRequestSchema>;

export const UpdateOperatorRequestSchema = z
  .object({
    full_name: OperatorFullNameSchema.optional(),
    phone: OperatorPhoneSchema.optional(),
    region_ids: OperatorRegionIdsSchema.optional(),
    all_regions: OperatorAllRegionsSchema.optional(),
  })
  .meta({
    id: 'UpdateOperatorRequest',
    description:
      'Изменения оператора: переданные поля заменяются, остальные не меняются. `region_ids` — полный новый список регионов.',
  });

export type UpdateOperatorRequest = z.infer<typeof UpdateOperatorRequestSchema>;

export const ListOperatorsQuerySchema = PaginationQuerySchema.extend({
  status: z
    .string()
    .transform((value, ctx) => {
      const statuses = value.split(LIST_SEPARATOR).map((item) => item.trim());
      const valid = statuses.filter(isUserStatus);
      if (valid.length !== statuses.length) {
        ctx.addIssue({
          code: 'custom',
          message: `Expected statuses from: ${[...STATUS_VALUES].join(', ')}`,
        });
        return z.NEVER;
      }
      return [...new Set(valid)];
    })
    .optional()
    .meta({
      description:
        'Статусы через запятую: `invited`, `active`, `disabled`. Вкладки макета: «Активные» — `invited,active`, «Не активировали приглашение» — `invited`, «Архив» — `disabled`. Не задан — все.',
      example: 'invited,active',
    }),
  access: z.enum(OperatorAccess).optional().meta({
    description:
      'Фильтр по колонке «Доступ»: `linked`, `awaiting_activation`, `no_invitation`, `unlinked`.',
    example: OperatorAccess.AwaitingActivation,
  }),
  region_id: z.uuid().optional().meta({
    description:
      'Регион. Менеджер видит только свои регионы: чужой регион даёт пустой список.',
    example: REGION_EXAMPLE.id,
  }),
  q: z
    .string()
    .trim()
    .min(1)
    .max(USER_LIMITS.SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description:
        'Поиск по ФИО (подстрока, без учёта регистра) и телефону (по цифрам: `90 123` найдёт `+998901234567`).',
      example: 'юсуп',
    }),
});

export type ListOperatorsQuery = z.infer<typeof ListOperatorsQuerySchema>;

export const OperatorIdParamSchema = z.uuid().meta({
  description: 'Id оператора.',
  example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
});
