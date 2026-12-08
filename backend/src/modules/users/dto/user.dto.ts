import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import { UserStatus } from '../../../common/enums';
import { PaginationMetaSchema } from '../../../common/dto/pagination.dto';
import { OfficeRoleSchema } from '../../access/dto/office-role.schema';
import { RegionSchema } from '../../regions/dto/region.dto';

const datetime = () => z.iso.datetime({ offset: true });

/** Статусы сотрудника офиса (`invited` бывает только у операторов). */
export const OFFICE_USER_STATUSES = [
  UserStatus.Active,
  UserStatus.Disabled,
] as const;

export const OfficeUserStatusSchema = z.enum(OFFICE_USER_STATUSES).meta({
  description:
    '`active` — может входить; `disabled` — доступ отключён, все сеансы завершены, данные сохранены.',
  example: UserStatus.Active,
});

export const OfficeUserSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сотрудника.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    }),
    login: z
      .string()
      .meta({ description: 'Логин (нижний регистр).', example: 'm.tursunova' }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Малика Турсунова' }),
    email: z.string().nullable().meta({
      description:
        'Рабочая почта (нижний регистр); `null` только у записей, созданных до BE-1.08.',
      example: 'm.tursunova@korzinka.uz',
    }),
    role: OfficeRoleSchema,
    status: OfficeUserStatusSchema,
    language: z
      .enum(Locale)
      .meta({ description: 'Язык интерфейса и писем.', example: Locale.Ru }),
    all_regions: z.boolean().meta({
      description:
        '`true` — все регионы, включая добавленные позже: у суперадмина всегда (тогда `regions` пуст), у менеджера и утверждающего — если включено «Все регионы» (тогда в `regions` все действующие регионы).',
      example: false,
    }),
    regions: z
      .array(RegionSchema)
      .meta({ description: 'Назначенные регионы (зона видимости).' }),
    last_login_at: datetime().nullable().meta({
      description: 'Последний успешный вход; `null` — ещё не входил.',
      example: '2026-12-06T09:21:00.000Z',
    }),
    locked_until: datetime().nullable().meta({
      description:
        'Вход заблокирован после неудачных попыток до этого момента; `null` — не заблокирован. Снимается сбросом пароля.',
      example: null,
    }),
    created_at: datetime().meta({
      description: 'Когда создан.',
      example: '2026-11-02T06:00:00.000Z',
    }),
    updated_at: datetime().meta({
      description: 'Когда изменён.',
      example: '2026-12-01T11:12:00.000Z',
    }),
  })
  .meta({
    id: 'OfficeUser',
    description: 'Сотрудник офиса (входит в админку).',
  });

export type OfficeUser = z.infer<typeof OfficeUserSchema>;

export const RoleCountsSchema = z
  .object({
    manager: z.int().min(0).meta({ description: 'Менеджеры.', example: 8 }),
    approver: z.int().min(0).meta({ description: 'Утверждающие.', example: 3 }),
    super: z.int().min(0).meta({ description: 'Суперадмины.', example: 2 }),
  })
  .meta({
    id: 'RoleCounts',
    description:
      'Сколько сотрудников в каждой роли для вкладок экрана «Роли». Считается с теми же фильтрами `status`, `region_id`, `q`, но без фильтра `role`, поэтому не зависит от выбранной вкладки.',
  });

export type RoleCounts = z.infer<typeof RoleCountsSchema>;

export const OfficeUserPageMetaSchema = PaginationMetaSchema.extend({
  role_counts: RoleCountsSchema,
}).meta({
  id: 'OfficeUserPageMeta',
  description:
    'Сведения о странице списка сотрудников и число сотрудников по ролям.',
});

export const OfficeUserPageSchema = z
  .object({
    items: z
      .array(OfficeUserSchema)
      .meta({ description: 'Сотрудники текущей страницы.' }),
    meta: OfficeUserPageMetaSchema,
  })
  .meta({
    id: 'OfficeUserPage',
    description: 'Постраничный список сотрудников.',
  });

export type OfficeUserPage = z.infer<typeof OfficeUserPageSchema>;
