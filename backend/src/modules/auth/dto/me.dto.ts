import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';
import { UserRole } from '../../../common/enums';
import {
  OfficeRoleSchema,
  PermissionSchema,
} from '../../access/dto/office-role.schema';
import { Permission } from '../../access/permission.enum';
import { REGION_EXAMPLE, RegionSchema } from '../../regions/dto/region.dto';
import { AuthMethod } from '../auth-method.enum';

export const MeSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сотрудника.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    }),
    login: z
      .string()
      .meta({ description: 'Логин (нижний регистр).', example: 'd.yusupova' }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Дилноза Юсупова' }),
    email: z.string().meta({
      description: 'Рабочая почта.',
      example: 'd.yusupova@korzinka.uz',
    }),
    role: OfficeRoleSchema,
    language: z.enum(Locale).meta({
      description: 'Язык интерфейса из профиля: `ru`, `uz` (латиница), `en`.',
      example: Locale.Ru,
    }),
    all_regions: z.boolean().meta({
      description:
        '`true` — доступ ко всем регионам (суперадмин); тогда `regions` — полный список.',
      example: false,
    }),
    regions: z.array(RegionSchema).meta({
      description: 'Регионы в зоне видимости, в порядке показа.',
    }),
    permissions: z.array(PermissionSchema).meta({
      description:
        'Права из матрицы ролей. Админка показывает разделы и кнопки по ним; сервер проверяет права всё равно.',
    }),
    created_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда создана учётная запись (для блока «Мой профиль»).',
      example: '2026-11-02T06:00:00.000Z',
    }),
    auth_method: z.enum(AuthMethod).meta({
      description: 'Способ входа: сейчас всегда `password`.',
      example: AuthMethod.Password,
    }),
  })
  .meta({ id: 'Me', description: 'Текущий пользователь админки.' });

export type Me = z.infer<typeof MeSchema>;

export const ME_EXAMPLE: Me = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  login: 'd.yusupova',
  full_name: 'Дилноза Юсупова',
  email: 'd.yusupova@korzinka.uz',
  role: UserRole.Manager,
  language: Locale.Ru,
  all_regions: false,
  regions: [REGION_EXAMPLE],
  permissions: [
    Permission.DashboardView,
    Permission.ReviewView,
    Permission.ReviewEdit,
    Permission.PhotosView,
    Permission.ExportCreate,
    Permission.IndexesView,
    Permission.OperatorsView,
    Permission.OperatorsManage,
    Permission.PurchasePriceView,
  ],
  created_at: '2026-11-02T06:00:00.000Z',
  auth_method: AuthMethod.Password,
};
