import { z } from 'zod';
import { UserRole } from '../../../common/enums';
import { Permission, RegionScopeKind } from '../permission.enum';

/** Офисная роль в API: оператор в админку не входит. */
export const OfficeRoleSchema = z
  .enum([UserRole.Manager, UserRole.Approver, UserRole.Super])
  .meta({
    description:
      'Роль офиса: `manager` — менеджер (проверка, операторы в своих регионах), `approver` — утверждающий (финальное «Утверждено» в своих регионах), `super` — суперадмин (всё, все регионы).',
    example: UserRole.Manager,
  });

export const PermissionSchema = z.enum(Permission).meta({
  id: 'Permission',
  description: [
    'Право админки (матрица ролей BE-1.06):',
    '`dashboard.view` — дашборд; `review.view` — проверка, просмотр; `review.edit` — принять, поправить цену, вернуть, «Спасибо», передать на утверждение;',
    '`review.approve` — утвердить маркет; `photos.view` — фото; `export.create` — экспорт; `indexes.view` — индексы;',
    '`operators.view` / `operators.manage` — операторы: просмотр / приглашения и отвязка; `settings.manage` — настройки;',
    '`users.manage` — роли, сотрудники офиса и журнал аудита; `purchase_price.view` — закупочная цена и оборот.',
  ].join(' '),
  example: Permission.ReviewView,
});

export const RegionScopeKindSchema = z.enum(RegionScopeKind).meta({
  description:
    'Какие регионы видит роль: `all` — все (суперадмин), `assigned` — только назначенные сотруднику.',
  example: RegionScopeKind.Assigned,
});
