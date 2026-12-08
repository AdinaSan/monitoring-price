import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { OfficeRoleSchema } from '../../access/dto/office-role.schema';
import { USER_LIMITS } from '../users.constants';
import { OfficeUserStatusSchema } from './user.dto';
import {
  EmailSchema,
  FullNameSchema,
  LoginSchema,
  NewPasswordSchema,
  RegionIdsSchema,
  AllRegionsSchema,
} from './user-input.schemas';

export const ListUsersQuerySchema = PaginationQuerySchema.extend({
  role: OfficeRoleSchema.optional(),
  status: OfficeUserStatusSchema.optional(),
  region_id: z.uuid().optional().meta({
    description:
      'Сотрудники, работающие в регионе (суперадмины — во всех регионах, попадают всегда).',
    example: '0194a1b2-0000-7000-8000-000000000001',
  }),
  q: z
    .string()
    .trim()
    .min(1)
    .max(USER_LIMITS.SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description:
        'Поиск по ФИО, логину и почте (подстрока, без учёта регистра).',
      example: 'турсун',
    }),
});

export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;

export const CreateUserRequestSchema = z
  .object({
    login: LoginSchema,
    full_name: FullNameSchema,
    email: EmailSchema,
    role: OfficeRoleSchema,
    region_ids: RegionIdsSchema.default([]),
    all_regions: AllRegionsSchema.default(false),
    language: z.enum(Locale).default(Locale.Ru).meta({
      description: 'Язык интерфейса и писем, по умолчанию `ru`.',
      example: Locale.Ru,
    }),
    password: NewPasswordSchema,
  })
  .meta({
    id: 'CreateOfficeUserRequest',
    description: 'Новый сотрудник офиса.',
  });

export type CreateUserRequest = z.infer<typeof CreateUserRequestSchema>;

export const UpdateUserRequestSchema = z
  .object({
    full_name: FullNameSchema.optional(),
    email: EmailSchema.optional(),
    role: OfficeRoleSchema.optional(),
    region_ids: RegionIdsSchema.optional(),
    all_regions: AllRegionsSchema.optional(),
    status: OfficeUserStatusSchema.optional(),
    language: z
      .enum(Locale)
      .optional()
      .meta({ description: 'Язык интерфейса и писем.', example: Locale.Uz }),
  })
  .meta({
    id: 'UpdateOfficeUserRequest',
    description:
      'Изменения сотрудника: переданные поля заменяются, остальные не меняются. Логин не меняется.',
  });

export type UpdateUserRequest = z.infer<typeof UpdateUserRequestSchema>;

export const ResetPasswordRequestSchema = z
  .object({ password: NewPasswordSchema })
  .meta({
    id: 'ResetPasswordRequest',
    description: 'Новый пароль сотрудника.',
  });

export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

export const UserIdParamSchema = z.uuid().meta({
  description: 'Id сотрудника офиса.',
  example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
});
