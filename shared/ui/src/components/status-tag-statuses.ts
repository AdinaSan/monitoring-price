/**
 * Статусы строго по токенам дизайн-системы.
 * Маркет/корзина в волне: not-started · in-progress · collected · rework · approved.
 * Строка SKU: unchecked · checked · warning · error · promo · variant (нет в наличии, аналог, другая упаковка) · office-edit.
 * Это визуальные варианты тега, а не доменные статусы: доменные (ТЗ, раздел 7) лежат в `@pm/i18n`,
 * приложения сами сопоставляют их вариантам (`unchecked` — «Не отмечено», `checked` — «Проверено офисом»).
 */
export const STATUS_CLASS = {
  "not-started": "bg-status-not-started-bg text-status-not-started-fg",
  "in-progress": "bg-status-in-progress-bg text-status-in-progress-fg",
  collected: "bg-status-collected-bg text-status-collected-fg",
  rework: "bg-status-rework-bg text-status-rework-fg",
  approved: "bg-status-approved-bg text-status-approved-fg",
  unchecked: "bg-sku-unchecked-bg text-sku-unchecked-fg",
  checked: "bg-sku-checked-bg text-sku-checked-fg",
  warning: "bg-sku-warning-bg text-sku-warning-fg",
  error: "bg-sku-error-bg text-sku-error-fg",
  promo: "bg-sku-promo-bg text-sku-promo-fg",
  variant: "bg-sku-variant-bg text-sku-variant-fg",
  "office-edit": "bg-tag-office-edit-bg text-tag-office-edit-fg",
} as const;

export type StatusTagStatus = keyof typeof STATUS_CLASS;
export type MarketStatus = Extract<
  StatusTagStatus,
  "not-started" | "in-progress" | "collected" | "rework" | "approved"
>;
export type SkuRowStatus = Exclude<StatusTagStatus, MarketStatus>;

export const MARKET_STATUSES: readonly MarketStatus[] = [
  "not-started",
  "in-progress",
  "collected",
  "rework",
  "approved",
];
export const SKU_STATUSES: readonly SkuRowStatus[] = [
  "unchecked",
  "checked",
  "warning",
  "error",
  "promo",
  "variant",
  "office-edit",
];
