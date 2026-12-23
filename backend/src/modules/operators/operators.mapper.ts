import { InvitationStatus, UserStatus } from '../../common/enums';
import type { Region } from '../regions/dto/region.dto';
import type { InvitationRow } from '../invitations/invitations.repository';
import {
  effectiveInvitationStatus,
  type IssuedInvitation,
} from '../invitations/invitations.service';
import type {
  IssuedInvitationView,
  Operator,
  OperatorInvitationSummary,
} from './dto/operator.dto';
import { OperatorAccess } from './operator-access.enum';
import type { OperatorUserRow } from './operators.repository';

/** Колонка «Доступ» по статусу оператора и его последнему приглашению. */
export function operatorAccessOf(
  status: UserStatus,
  invitationStatus: InvitationStatus | null,
): OperatorAccess {
  switch (status) {
    case UserStatus.Active:
      return OperatorAccess.Linked;
    case UserStatus.Disabled:
      return OperatorAccess.Unlinked;
    case UserStatus.Invited:
      return invitationStatus === InvitationStatus.Active
        ? OperatorAccess.AwaitingActivation
        : OperatorAccess.NoInvitation;
  }
}

function toInvitationSummary(
  invitation: InvitationRow,
  now: Date,
): OperatorInvitationSummary {
  return {
    id: invitation.id,
    status: effectiveInvitationStatus(invitation, now),
    created_at: invitation.createdAt.toISOString(),
    expires_at: invitation.expiresAt.toISOString(),
    used_at: invitation.usedAt?.toISOString() ?? null,
  };
}

/** Строка БД → ответ API. `now` — чтобы просроченная ссылка показывалась как `expired`. */
export function toOperator(
  user: OperatorUserRow,
  regions: readonly Region[],
  invitation: InvitationRow | undefined,
  now: Date,
): Operator {
  const summary =
    invitation === undefined ? null : toInvitationSummary(invitation, now);
  return {
    id: user.id,
    full_name: user.fullName,
    phone: user.phone ?? '',
    regions: [...regions],
    all_regions: user.allRegions,
    language: user.locale,
    status: user.status,
    access: operatorAccessOf(user.status, summary?.status ?? null),
    telegram_id: user.telegramId,
    invitation: summary,
    last_login_at: user.lastLoginAt?.toISOString() ?? null,
    created_at: user.createdAt.toISOString(),
    updated_at: user.updatedAt.toISOString(),
  };
}

export function toIssuedInvitationView(
  issued: IssuedInvitation,
): IssuedInvitationView {
  return {
    id: issued.invitation.id,
    link: issued.link,
    expires_at: issued.invitation.expiresAt.toISOString(),
    ttl_hours: issued.ttlHours,
  };
}
