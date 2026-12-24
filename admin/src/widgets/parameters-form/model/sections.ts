import type { ParameterKey } from "@/shared/api";

/** Разделы экрана: по тому, что человек хочет поменять, а не по устройству системы. Редкое — в конце. */
export const PARAMETER_SECTIONS = [
  "collecting",
  "days",
  "index",
  "messages",
  "links",
  "contacts",
  "security",
] as const;
export type ParameterSection = (typeof PARAMETER_SECTIONS)[number];

const SECTION_OF: Record<ParameterKey, ParameterSection> = {
  price_deviation_threshold_percent: "collecting",
  price_ratio_review_threshold: "collecting",
  lock_timeout_minutes: "collecting",
  lock_reminder_minutes: "collecting",
  free_store_choice_enabled: "collecting",
  collection_days_week: "days",
  collection_days_two_weeks: "days",
  collection_days_month: "days",
  market_median_min_competitors: "index",
  sales_weight_period_days: "index",
  first_price_diff_from_competitor: "index",
  thanks_digest_time: "messages",
  review_digest_email_time: "messages",
  invitation_ttl_hours: "links",
  invitation_revoke_on_phone_mismatch: "links",
  export_temporary_link_ttl_days: "links",
  photo_retention_months: "links",
  photo_max_dimension_px: "links",
  superadmin_contact_name: "contacts",
  superadmin_contact_email: "contacts",
  superadmin_contact_phone: "contacts",
  admin_session_ttl_hours: "security",
  admin_session_remember_ttl_days: "security",
  login_max_failed_attempts: "security",
  login_lockout_minutes: "security",
  password_min_length: "security",
  app_session_ttl_hours: "security",
  app_init_data_max_age_seconds: "security",
};

const KEY_ORDER = Object.keys(SECTION_OF);

/** Параметры раздела в порядке таблицы выше. */
export function sectionItems<T extends { key: ParameterKey }>(
  parameters: readonly T[],
  section: ParameterSection,
): T[] {
  return parameters
    .filter((item) => SECTION_OF[item.key] === section)
    .toSorted((a, b) => KEY_ORDER.indexOf(a.key) - KEY_ORDER.indexOf(b.key));
}
