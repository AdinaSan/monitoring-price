import { InvitationStatus, UserStatus } from '../../common/enums';
import { effectiveInvitationStatus } from '../invitations/invitations.service';
import { InviteRejectionReason } from './bot-internal.enums';

/*
 * Решение «что делать с активацией» — чистая функция над состоянием из БД,
 * чтобы все исходы (включая идемпотентный повтор) проверялись unit-тестами без БД.
 */

export interface ActivationInvitation {
  status: InvitationStatus;
  expiresAt: Date;
  phone: string;
  usedByTelegramId: number | null;
}

export interface ActivationUser {
  id: string;
  status: UserStatus;
  telegramId: number | null;
  archivedAt: Date | null;
}

export interface ActivationState {
  invitation: ActivationInvitation | undefined;
  user: ActivationUser | undefined;
  telegramId: number;
  /** Номер из Telegram в E.164; `null` — не разобрался. */
  phone: string | null;
  now: Date;
  /** По этой (уже погашенной) ссылке с этого аккаунта уже был «номер не совпал» — повтор запроса. */
  mismatchAlreadyRecorded: boolean;
  /** Другой неархивный пользователь, к которому уже привязан этот Telegram-аккаунт. */
  telegramHolder: { id: string; status: UserStatus } | undefined;
}

export enum ActivationDecisionKind {
  /** Привязать Telegram, погасить ссылку, сохранить язык. */
  Activate = 'activate',
  /** Повтор успешной активации тем же аккаунтом — тот же ответ без изменений. */
  AlreadyActivated = 'already_activated',
  PhoneMismatch = 'phone_mismatch',
  Expired = 'expired',
  Used = 'used',
  Revoked = 'revoked',
}

export type ActivationDecision =
  | {
      kind: ActivationDecisionKind.Activate;
      /**
       * Оператор в архиве, у которого надо снять этот Telegram: офис завёл человека заново
       * (например, с новым номером), и доступ он получает по новой записи.
       */
      releaseTelegramFrom: string | null;
    }
  | { kind: ActivationDecisionKind.AlreadyActivated }
  | {
      kind: ActivationDecisionKind.PhoneMismatch;
      /** `false` — повтор: событие уже записано, ничего не менять. */
      record: boolean;
      /** Аккаунт привязан к другому оператору (номер в Telegram сменили) — тоже «не совпал». */
      telegramInUse: boolean;
    }
  | {
      kind: ActivationDecisionKind.Expired;
      reason: InviteRejectionReason;
      /** Пометить `active` с истёкшим сроком как `expired`. */
      markExpired: boolean;
    }
  | { kind: ActivationDecisionKind.Used }
  | { kind: ActivationDecisionKind.Revoked };

const expired = (
  reason: InviteRejectionReason,
  markExpired = false,
): ActivationDecision => ({
  kind: ActivationDecisionKind.Expired,
  reason,
  markExpired,
});

const mismatch = (
  record: boolean,
  telegramInUse = false,
): ActivationDecision => ({
  kind: ActivationDecisionKind.PhoneMismatch,
  record,
  telegramInUse,
});

export function decideActivation(state: ActivationState): ActivationDecision {
  const { invitation, user } = state;
  if (!invitation || !user || user.archivedAt !== null) {
    return expired(InviteRejectionReason.NotFound);
  }
  if (user.status === UserStatus.Disabled) {
    return { kind: ActivationDecisionKind.Revoked };
  }
  switch (effectiveInvitationStatus(invitation, state.now)) {
    case InvitationStatus.Used:
      return invitation.usedByTelegramId === state.telegramId &&
        user.telegramId === state.telegramId &&
        user.status === UserStatus.Active
        ? { kind: ActivationDecisionKind.AlreadyActivated }
        : { kind: ActivationDecisionKind.Used };
    case InvitationStatus.Revoked:
      return state.mismatchAlreadyRecorded
        ? mismatch(false)
        : expired(InviteRejectionReason.Revoked);
    case InvitationStatus.Expired:
      return expired(
        InviteRejectionReason.Expired,
        invitation.status === InvitationStatus.Active,
      );
    case InvitationStatus.Active:
      break;
  }
  if (state.phone === null || state.phone !== invitation.phone) {
    return mismatch(true);
  }
  const holder = state.telegramHolder;
  if (holder && holder.status !== UserStatus.Disabled) {
    return mismatch(true, true);
  }
  return {
    kind: ActivationDecisionKind.Activate,
    releaseTelegramFrom: holder?.id ?? null,
  };
}
