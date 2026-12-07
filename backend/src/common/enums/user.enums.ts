/*
 * Перечисления пользователей, входа и доступа (ТЗ, разделы 2, 8, 9, 11).
 * Значения совпадают с Postgres-enum в src/database/schema/enums.ts.
 */

/** Роль пользователя (ТЗ, раздел 2). «Проверяющий» объединён с «Менеджером». */
export enum UserRole {
  /** Работает только в Telegram-боте и Mini App. */
  Operator = 'operator',
  /** Админка, свои регионы: назначение, проверка, операторы. */
  Manager = 'manager',
  /** Админка: финальное «Утверждено» по принципу четырёх глаз. */
  Approver = 'approver',
  /** Админка, все регионы: всё плюс справочники и параметры. */
  Super = 'super',
}

/** Состояние учётной записи. Мягкое удаление (отвязан, в архиве) — отдельно, `archived_at`. */
export enum UserStatus {
  /** Оператор приглашён, вход по ссылке ещё не выполнен. */
  Invited = 'invited',
  Active = 'active',
  /** Доступ отключён офисом: вход и Mini App недоступны, данные сохраняются. */
  Disabled = 'disabled',
}

/** Канал сессии: админка (cookie) или Mini App (Bearer после проверки initData). */
export enum SessionKind {
  Admin = 'admin',
  MiniApp = 'mini_app',
}

/** Причина неудачной попытки входа в админку (журнал попыток, BE-1.04). */
export enum LoginFailureReason {
  /** Неизвестный логин или неверный пароль — наружу не различаем. */
  InvalidCredentials = 'invalid_credentials',
  /** Вход заблокирован после серии неудачных попыток. */
  Locked = 'locked',
  /** Вход в админку запрещён: учётная запись отключена или без офисной роли (`no_role`). */
  Disabled = 'disabled',
}

/** Состояние ссылки-приглашения оператора (ТЗ, раздел 2: 72 часа, одноразовая). */
export enum InvitationStatus {
  Active = 'active',
  Used = 'used',
  /** Отозвана офисом или погашена перевыпуском. */
  Revoked = 'revoked',
  /** Истёк срок действия. */
  Expired = 'expired',
}

/** Событие журнала доступа оператора (BE-1.13, ТЗ, раздел 11). */
export enum AccessEventType {
  InviteCreated = 'invite_created',
  InviteReissued = 'invite_reissued',
  InviteRevoked = 'invite_revoked',
  /** Вход по ссылке с совпавшим номером телефона. */
  Activated = 'activated',
  /** Номер из Telegram не совпал с приглашением — офису уходит уведомление. */
  PhoneMismatch = 'phone_mismatch',
  /** Попытка входа по устаревшей или уже использованной ссылке. */
  InviteRejected = 'invite_rejected',
  /** Посторонний без приглашения написал боту. */
  StrangerRejected = 'stranger_rejected',
  /** Доступ отключён офисом (отвязка оператора). */
  AccessDisabled = 'access_disabled',
  AccessRestored = 'access_restored',
  /** Изменена роль или регионы пользователя. */
  RoleChanged = 'role_changed',
}
