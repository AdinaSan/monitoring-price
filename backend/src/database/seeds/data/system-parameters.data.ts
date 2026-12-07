import { SystemParameterKey, SystemParameterType } from '../../../common/enums';

/** Значение параметра по умолчанию; тип значения согласован с value_type (CHECK в БД). */
export type SystemParameterDefault =
  | {
      key: SystemParameterKey;
      valueType: SystemParameterType.Integer | SystemParameterType.Decimal;
      value: number;
    }
  | {
      key: SystemParameterKey;
      valueType: SystemParameterType.Boolean;
      value: boolean;
    }
  | {
      key: SystemParameterKey;
      valueType: SystemParameterType.String | SystemParameterType.TimeOfDay;
      value: string;
    };

const { Integer, Decimal, Boolean, TimeOfDay } = SystemParameterType;

/**
 * Значения параметров по умолчанию. Каждое число — из ТЗ или решённого вопроса (ссылка рядом).
 * Сид не перезаписывает значения, уже изменённые суперадмином.
 */
export const SYSTEM_PARAMETER_DEFAULTS: readonly SystemParameterDefault[] = [
  // ТЗ §4 «Подсказки оператору», §5 «Параметры»: отклонение от прошлой цены больше 30% → «Внимание».
  {
    key: SystemParameterKey.PriceDeviationThresholdPercent,
    valueType: Integer,
    value: 30,
  },
  // ТЗ §6 «Какие строки»: строка с отличием цен больше чем в 2 раза ждёт проверки офиса.
  {
    key: SystemParameterKey.PriceRatioReviewThreshold,
    valueType: Decimal,
    value: 2,
  },
  // ТЗ §5 «Параметры» (3 ч), §7 правило 1: автоосвобождение маркета без активности.
  {
    key: SystemParameterKey.LockTimeoutMinutes,
    valueType: Integer,
    value: 180,
  },
  // ТЗ §4 «Бот», §7 правило 1: напоминание за 15 минут до автоосвобождения.
  {
    key: SystemParameterKey.LockReminderMinutes,
    valueType: Integer,
    value: 15,
  },
  // ТЗ §4 «Мои задания», §5 «Параметры»: свободный выбор маркетов.
  // TODO(Q-32): значение по умолчанию в ТЗ не задано; выключено — только назначенные маркеты.
  {
    key: SystemParameterKey.FreeStoreChoiceEnabled,
    valueType: Boolean,
    value: false,
  },
  // ТЗ §2 «Правила доступа», §5 «Параметры»: ссылка-приглашение действует 72 часа.
  { key: SystemParameterKey.InvitationTtlHours, valueType: Integer, value: 72 },
  // TODO(Q-29): после несовпадения номера приглашение гаснет, офис перевыпускает ссылку (предложение).
  {
    key: SystemParameterKey.InvitationRevokeOnPhoneMismatch,
    valueType: Boolean,
    value: true,
  },
  // backend/docs/contracts/app-auth.md: срок годности initData Mini App — предложение 24 ч.
  {
    key: SystemParameterKey.AppInitDataMaxAgeSeconds,
    valueType: Integer,
    value: 86_400,
  },
  // backend/docs/contracts/app-auth.md: время жизни сессии Mini App — предложение 12 ч.
  {
    key: SystemParameterKey.AppSessionTtlHours,
    valueType: Integer,
    value: 12,
  },
  // ТЗ §8 «Вход в админку», §11, §12: после 5 неудачных попыток вход блокируется на 15 минут.
  {
    key: SystemParameterKey.LoginMaxFailedAttempts,
    valueType: Integer,
    value: 5,
  },
  {
    key: SystemParameterKey.LoginLockoutMinutes,
    valueType: Integer,
    value: 15,
  },
  // TODO(Q-19): длительность сессии админки — предложение 12 ч, с «Запомнить меня» — 30 дней.
  {
    key: SystemParameterKey.AdminSessionTtlHours,
    valueType: Integer,
    value: 12,
  },
  {
    key: SystemParameterKey.AdminSessionRememberTtlDays,
    valueType: Integer,
    value: 30,
  },
  // ТЗ §6 «Покрытие», §11: ниже 70% PI показан серым и не используется в выводах.
  {
    key: SystemParameterKey.PiCoverageThresholdPercent,
    valueType: Integer,
    value: 70,
  },
  // ТЗ §6 «Медиана рынка»: считается, если товар найден хотя бы у 3 конкурентов.
  {
    key: SystemParameterKey.MarketMedianMinCompetitors,
    valueType: Integer,
    value: 3,
  },
  // ТЗ §6 «Вес SKU»: объём продаж за последние 10 дней перед волной.
  {
    key: SystemParameterKey.SalesWeightPeriodDays,
    valueType: Integer,
    value: 10,
  },
  // Q-08: срок сбора по умолчанию — неделя 3 дня, 2 недели 5, месяц 7.
  { key: SystemParameterKey.CollectionDaysWeek, valueType: Integer, value: 3 },
  {
    key: SystemParameterKey.CollectionDaysTwoWeeks,
    valueType: Integer,
    value: 5,
  },
  { key: SystemParameterKey.CollectionDaysMonth, valueType: Integer, value: 7 },
  // ТЗ §4 «Бот»: сводка благодарностей раз в день в 19:00 (APP_TZ).
  {
    key: SystemParameterKey.ThanksDigestTime,
    valueType: TimeOfDay,
    value: '19:00',
  },
  // Tasks/backend.md BE-4.11: письмо «строки ждут проверки» — сводка в 10:00 (APP_TZ).
  {
    key: SystemParameterKey.ReviewDigestEmailTime,
    valueType: TimeOfDay,
    value: '10:00',
  },
  // ТЗ §5 «Экспорт», §12 «Фото»: временные ссылки на фото — 30 дней.
  // Q-45: «Средняя разница» в сводке First Price — от нашей цены (по умолчанию) или от цены конкурента.
  {
    key: SystemParameterKey.FirstPriceDiffFromCompetitor,
    valueType: Boolean,
    value: false,
  },
  {
    key: SystemParameterKey.ExportTemporaryLinkTtlDays,
    valueType: Integer,
    value: 30,
  },
  // ТЗ §12 «Фото»: срок хранения 12 месяцев. TODO(Q-01): значение — предложение, ждёт решения.
  {
    key: SystemParameterKey.PhotoRetentionMonths,
    valueType: Integer,
    value: 12,
  },
  // ТЗ §12 «Фото»: сжатие на телефоне до ~1600 px по большей стороне.
  {
    key: SystemParameterKey.PhotoMaxDimensionPx,
    valueType: Integer,
    value: 1600,
  },
  // TODO(Q-32): минимальная длина пароля офиса — предложение 12 символов (NIST).
  {
    key: SystemParameterKey.PasswordMinLength,
    valueType: Integer,
    value: 12,
  },
  // Контакт суперадмина на экране «Нет доступа» (backend/docs/contracts/admin-auth.md).
  // Пустая строка — берётся из учётной записи самого давнего активного суперадмина.
  {
    key: SystemParameterKey.SuperadminContactName,
    valueType: SystemParameterType.String,
    value: '',
  },
  {
    key: SystemParameterKey.SuperadminContactEmail,
    valueType: SystemParameterType.String,
    value: '',
  },
  {
    key: SystemParameterKey.SuperadminContactPhone,
    valueType: SystemParameterType.String,
    value: '',
  },
];
