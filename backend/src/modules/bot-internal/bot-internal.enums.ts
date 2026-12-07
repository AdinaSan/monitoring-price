/*
 * Перечисления внутреннего API бота — значения 1:1 с bot/app/clients/models.py (контракт bot/docs/internal-api.md).
 */

/** Состояние ссылки-приглашения для бота (`GET /invitations/{token}`). */
export enum BotInvitationStatus {
  Valid = 'valid',
  Expired = 'expired',
  Used = 'used',
  NotFound = 'not_found',
}

/** Итог активации по номеру телефона (`POST /activate`). */
export enum ActivationStatus {
  Activated = 'activated',
  PhoneMismatch = 'phone_mismatch',
  InvitationExpired = 'invitation_expired',
  InvitationUsed = 'invitation_used',
  Revoked = 'revoked',
}

/** Состояние Telegram-аккаунта (`GET /users/{telegram_id}`). */
export enum BotUserState {
  Active = 'active',
  Revoked = 'revoked',
  Unknown = 'unknown',
}

/** Почему ссылка отклонена — `details.reason` события `invite_rejected` журнала доступа. */
export enum InviteRejectionReason {
  NotFound = 'not_found',
  Expired = 'expired',
  Revoked = 'revoked',
  Used = 'used',
  OperatorDisabled = 'operator_disabled',
}
