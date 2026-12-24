import { pgEnum } from 'drizzle-orm/pg-core';
import { Locale } from '../../common/constants/locale.constants';
import {
  AccessEventType,
  AssignmentKind,
  BasketComposition,
  BasketFrequency,
  BasketKind,
  BasketVersionStatus,
  ChainKind,
  ChangeSource,
  ExportStatus,
  ImportKind,
  ImportRowAction,
  ImportStatus,
  InvitationStatus,
  LockReleaseReason,
  LoginFailureReason,
  MarketStatus,
  NotificationChannel,
  NotificationEvent,
  PackUnit,
  PhotoLinkMode,
  PiMode,
  MetricFormat,
  MetricLevel,
  ProductGroup,
  PromoIndexRule,
  PromoInputField,
  RowAvailability,
  RowEventAction,
  RowStatus,
  RowWarning,
  SessionKind,
  SkuSet,
  SkuSource,
  SystemParameterType,
  UserRole,
  UserStatus,
  WaveCloseReason,
  WaveStatus,
  ReserveMode,
  StoreRole,
} from '../../common/enums';

/*
 * Postgres-enum. Значения берутся из TS-enum в src/common/enums — единственный источник.
 * Новое значение добавляется миграцией ALTER TYPE … ADD VALUE (не ломает данные);
 * удаление или переименование значения — ломающее изменение, его избегаем.
 */

export const localeEnum = pgEnum('locale', Locale);

export const userRoleEnum = pgEnum('user_role', UserRole);
export const userStatusEnum = pgEnum('user_status', UserStatus);
export const sessionKindEnum = pgEnum('session_kind', SessionKind);
export const loginFailureReasonEnum = pgEnum(
  'login_failure_reason',
  LoginFailureReason,
);
export const invitationStatusEnum = pgEnum(
  'invitation_status',
  InvitationStatus,
);
export const accessEventTypeEnum = pgEnum('access_event_type', AccessEventType);

export const chainKindEnum = pgEnum('chain_kind', ChainKind);
export const storeRoleEnum = pgEnum('store_role', StoreRole);
export const reserveModeEnum = pgEnum('reserve_mode', ReserveMode);
export const productGroupEnum = pgEnum('product_group', ProductGroup);
export const skuSourceEnum = pgEnum('sku_source', SkuSource);
export const skuSetEnum = pgEnum('sku_set', SkuSet);
export const packUnitEnum = pgEnum('pack_unit', PackUnit);
export const promoIndexRuleEnum = pgEnum('promo_index_rule', PromoIndexRule);
export const promoInputFieldEnum = pgEnum('promo_input_field', PromoInputField);

export const basketFrequencyEnum = pgEnum('basket_frequency', BasketFrequency);
export const basketKindEnum = pgEnum('basket_kind', BasketKind);
export const basketCompositionEnum = pgEnum(
  'basket_composition',
  BasketComposition,
);
export const basketVersionStatusEnum = pgEnum(
  'basket_version_status',
  BasketVersionStatus,
);
export const waveStatusEnum = pgEnum('wave_status', WaveStatus);
export const waveCloseReasonEnum = pgEnum('wave_close_reason', WaveCloseReason);
export const marketStatusEnum = pgEnum('market_status', MarketStatus);
export const rowStatusEnum = pgEnum('row_status', RowStatus);
export const rowAvailabilityEnum = pgEnum('row_availability', RowAvailability);
export const rowWarningEnum = pgEnum('row_warning', RowWarning);
export const rowEventActionEnum = pgEnum('row_event_action', RowEventAction);
export const changeSourceEnum = pgEnum('change_source', ChangeSource);
export const assignmentKindEnum = pgEnum('assignment_kind', AssignmentKind);
export const lockReleaseReasonEnum = pgEnum(
  'lock_release_reason',
  LockReleaseReason,
);

export const exportStatusEnum = pgEnum('export_status', ExportStatus);
export const photoLinkModeEnum = pgEnum('photo_link_mode', PhotoLinkMode);
export const piModeEnum = pgEnum('pi_mode', PiMode);
export const metricFormatEnum = pgEnum('metric_format', MetricFormat);
export const metricLevelEnum = pgEnum('metric_level', MetricLevel);
export const notificationChannelEnum = pgEnum(
  'notification_channel',
  NotificationChannel,
);
export const notificationEventEnum = pgEnum(
  'notification_event',
  NotificationEvent,
);
export const systemParameterTypeEnum = pgEnum(
  'system_parameter_type',
  SystemParameterType,
);

export const importKindEnum = pgEnum('import_kind', ImportKind);
export const importStatusEnum = pgEnum('import_status', ImportStatus);
export const importRowActionEnum = pgEnum('import_row_action', ImportRowAction);
