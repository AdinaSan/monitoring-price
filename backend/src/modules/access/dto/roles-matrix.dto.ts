import { z } from 'zod';
import { UserRole } from '../../../common/enums';
import { Permission, RegionScopeKind } from '../permission.enum';
import {
  OfficeRoleSchema,
  PermissionSchema,
  RegionScopeKindSchema,
} from './office-role.schema';

export const RolePermissionsSchema = z
  .object({
    role: OfficeRoleSchema,
    region_scope: RegionScopeKindSchema,
    permissions: z.array(PermissionSchema).meta({
      description: 'Права роли в порядке списка `permissions` матрицы.',
    }),
  })
  .meta({ id: 'RolePermissions', description: 'Права одной роли.' });

export const RolesMatrixResponseSchema = z
  .object({
    permissions: z.array(PermissionSchema).meta({
      description: 'Все права системы — строки матрицы, в порядке показа.',
    }),
    roles: z.array(RolePermissionsSchema).meta({
      description:
        'Офисные роли — столбцы матрицы: менеджер, утверждающий, суперадмин.',
    }),
  })
  .meta({
    id: 'RolesMatrixResponse',
    description:
      'Матрица прав «роль → права» (только чтение). Названия прав и ролей на трёх языках — в i18n фронтенда по ключам.',
  });

export type RolesMatrixResponse = z.infer<typeof RolesMatrixResponseSchema>;

export const ROLES_MATRIX_EXAMPLE: RolesMatrixResponse = {
  permissions: Object.values(Permission),
  roles: [
    {
      role: UserRole.Manager,
      region_scope: RegionScopeKind.Assigned,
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
    },
  ],
};
