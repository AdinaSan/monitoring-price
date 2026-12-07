import type { Permission } from "@/shared/api";

/**
 * Права → ключи словаря. В ключах i18next точка — разделитель вложенности, поэтому `dashboard.view`
 * хранится как `dashboard_view`. `Record<Permission, …>` не даёт забыть новое право: компилятор потребует запись.
 */
export const PERMISSION_TEXT_KEY = {
  "dashboard.view": "dashboard_view",
  "review.view": "review_view",
  "review.edit": "review_edit",
  "review.approve": "review_approve",
  "photos.view": "photos_view",
  "export.create": "export_create",
  "indexes.view": "indexes_view",
  "operators.view": "operators_view",
  "operators.manage": "operators_manage",
  "settings.manage": "settings_manage",
  "users.manage": "users_manage",
  "purchase_price.view": "purchase_price_view",
} as const satisfies Record<Permission, string>;
