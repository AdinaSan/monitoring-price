import { UserRole } from '../../common/enums';

/**
 * Права админки (контракт admin-auth.md, «Права»). Плоский список ключей: админка показывает
 * разделы и кнопки по нему, сервер проверяет каждое действие (`@RequirePermissions`).
 * Новый ключ — только вместе с контрактом и `PERMISSIONS` админки (иначе фронтенд не разберёт `Me`).
 */
export enum Permission {
  DashboardView = 'dashboard.view',
  ReviewView = 'review.view',
  /** Принять, поправить цену, вернуть, «Спасибо», передать на утверждение. */
  ReviewEdit = 'review.edit',
  /** Утвердить маркет (четыре глаза проверяются отдельно). */
  ReviewApprove = 'review.approve',
  PhotosView = 'photos.view',
  ExportCreate = 'export.create',
  /** Индексы (этап 3). */
  IndexesView = 'indexes.view',
  OperatorsView = 'operators.view',
  /** Приглашения, назначения, отвязка операторов. */
  OperatorsManage = 'operators.manage',
  /** Справочник, корзины, маркеты, параметры, промо, бот. */
  SettingsManage = 'settings.manage',
  /** Роли и сотрудники офиса, журнал аудита. */
  UsersManage = 'users.manage',
  /** Закупочная цена и оборот (BE-1.07). */
  PurchasePriceView = 'purchase_price.view',
}

/** Офисные роли — те, кто входит в админку. Оператор работает только в боте и Mini App. */
export const OFFICE_ROLES = [
  UserRole.Manager,
  UserRole.Approver,
  UserRole.Super,
] as const;

export type OfficeRole = (typeof OFFICE_ROLES)[number];

export function isOfficeRole(role: UserRole): role is OfficeRole {
  return OFFICE_ROLES.some((officeRole) => officeRole === role);
}

/** Какие регионы видит роль: все или только назначенные (`user_regions`). */
export enum RegionScopeKind {
  All = 'all',
  Assigned = 'assigned',
}
