/**
 * Ключи параметров системы (таблица system_parameters; ТЗ, раздел 5 «Параметры»).
 * Единица измерения — в имени ключа. Значения по умолчанию и ссылки на ТЗ —
 * src/database/seeds/data/system-parameters.data.ts.
 */
export enum SystemParameterKey {
  PriceDeviationThresholdPercent = 'price_deviation_threshold_percent',
  PriceRatioReviewThreshold = 'price_ratio_review_threshold',
  LockTimeoutMinutes = 'lock_timeout_minutes',
  LockReminderMinutes = 'lock_reminder_minutes',
  FreeStoreChoiceEnabled = 'free_store_choice_enabled',
  InvitationTtlHours = 'invitation_ttl_hours',
  InvitationRevokeOnPhoneMismatch = 'invitation_revoke_on_phone_mismatch',
  AppInitDataMaxAgeSeconds = 'app_init_data_max_age_seconds',
  AppSessionTtlHours = 'app_session_ttl_hours',
  LoginMaxFailedAttempts = 'login_max_failed_attempts',
  LoginLockoutMinutes = 'login_lockout_minutes',
  AdminSessionTtlHours = 'admin_session_ttl_hours',
  AdminSessionRememberTtlDays = 'admin_session_remember_ttl_days',
  PiCoverageThresholdPercent = 'pi_coverage_threshold_percent',
  MarketMedianMinCompetitors = 'market_median_min_competitors',
  FirstPriceDiffFromCompetitor = 'first_price_diff_from_competitor',
  SalesWeightPeriodDays = 'sales_weight_period_days',
  CollectionDaysWeek = 'collection_days_week',
  CollectionDaysTwoWeeks = 'collection_days_two_weeks',
  CollectionDaysMonth = 'collection_days_month',
  ThanksDigestTime = 'thanks_digest_time',
  ReviewDigestEmailTime = 'review_digest_email_time',
  ExportTemporaryLinkTtlDays = 'export_temporary_link_ttl_days',
  PhotoRetentionMonths = 'photo_retention_months',
  PhotoMaxDimensionPx = 'photo_max_dimension_px',
  PasswordMinLength = 'password_min_length',
  SuperadminContactName = 'superadmin_contact_name',
  SuperadminContactEmail = 'superadmin_contact_email',
  SuperadminContactPhone = 'superadmin_contact_phone',
}
