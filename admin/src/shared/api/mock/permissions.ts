import type { AdminRole, Permission, RolePermissions, RolesMatrix } from "../types";

/**
 * Копия матрицы прав бэкенда (`backend/src/modules/access/permission-matrix.ts`) для мока.
 * В реальной работе права приходят из `Me.permissions` и `GET /admin/roles/matrix`; при изменении
 * матрицы на бэкенде эту копию нужно обновить вручную.
 */
const ALL_PERMISSIONS = [
  "dashboard.view",
  "review.view",
  "review.edit",
  "review.approve",
  "photos.view",
  "export.create",
  "indexes.view",
  "operators.view",
  "operators.manage",
  "settings.manage",
  "users.manage",
  "purchase_price.view",
] as const satisfies readonly Permission[];

const COMMON: readonly Permission[] = [
  "dashboard.view",
  "photos.view",
  "indexes.view",
  "export.create",
  "purchase_price.view",
];

const GRANTED: Record<AdminRole, readonly Permission[]> = {
  manager: [...COMMON, "review.view", "review.edit", "operators.view", "operators.manage"],
  approver: [...COMMON, "review.view", "review.approve"],
  super: ALL_PERMISSIONS,
};

/** Права роли в порядке матрицы. */
export function permissionsOf(role: AdminRole): Permission[] {
  return ALL_PERMISSIONS.filter((permission) => GRANTED[role].includes(permission));
}

function rolePermissions(role: AdminRole): RolePermissions {
  return {
    role,
    region_scope: role === "super" ? "all" : "assigned",
    permissions: permissionsOf(role),
  };
}

export function buildMockMatrix(): RolesMatrix {
  return {
    permissions: [...ALL_PERMISSIONS],
    roles: [rolePermissions("manager"), rolePermissions("approver"), rolePermissions("super")],
  };
}
