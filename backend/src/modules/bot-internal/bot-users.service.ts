import { Injectable } from '@nestjs/common';
import type { Locale } from '../../common/constants/locale.constants';
import { InvitationStatus, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { hashOpaqueToken } from '../../common/security/opaque-token';
import { Clock } from '../../common/time/clock';
import { InvitationsRepository } from '../invitations/invitations.repository';
import {
  effectiveInvitationStatus,
  InvitationsService,
} from '../invitations/invitations.service';
import { BotInvitationStatus, BotUserState } from './bot-internal.enums';
import { BotInternalRepository } from './bot-internal.repository';
import type { BotUserStatus, InvitationCheck } from './dto/bot-internal.dto';

/** Состояние ссылки для бота: погашенная любым способом ссылка — «больше не действует». */
const BOT_STATUS_BY_INVITATION: Record<InvitationStatus, BotInvitationStatus> =
  {
    [InvitationStatus.Active]: BotInvitationStatus.Valid,
    [InvitationStatus.Used]: BotInvitationStatus.Used,
    [InvitationStatus.Revoked]: BotInvitationStatus.Expired,
    [InvitationStatus.Expired]: BotInvitationStatus.Expired,
  };

/** Состояние аккаунта для бота: приглашённый, но не активировавший, боту неизвестен. */
const BOT_STATE_BY_USER: Record<UserStatus, BotUserState> = {
  [UserStatus.Active]: BotUserState.Active,
  [UserStatus.Disabled]: BotUserState.Revoked,
  [UserStatus.Invited]: BotUserState.Unknown,
};

/** Чтение для бота без побочных эффектов: ссылка, статус аккаунта; и сохранение языка (BE-1.12). */
@Injectable()
export class BotUsersService {
  constructor(
    private readonly repository: BotInternalRepository,
    private readonly invitationsRepository: InvitationsRepository,
    private readonly invitations: InvitationsService,
    private readonly clock: Clock,
  ) {}

  async checkInvitation(token: string): Promise<InvitationCheck> {
    const [found, ttlHours] = await Promise.all([
      this.invitationsRepository.findByTokenHash(hashOpaqueToken(token)),
      this.invitations.ttlHours(),
    ]);
    if (!found || found.user.archivedAt !== null) {
      return {
        status: BotInvitationStatus.NotFound,
        operator_name: null,
        ttl_hours: ttlHours,
      };
    }
    const status =
      found.user.status === UserStatus.Disabled
        ? BotInvitationStatus.Expired
        : BOT_STATUS_BY_INVITATION[
            effectiveInvitationStatus(found.invitation, this.clock.now())
          ];
    return { status, operator_name: found.user.fullName, ttl_hours: ttlHours };
  }

  async userStatus(telegramId: number): Promise<BotUserStatus> {
    const operator = await this.repository.findOperatorByTelegramId(telegramId);
    const state = operator
      ? BOT_STATE_BY_USER[operator.status]
      : BotUserState.Unknown;
    if (!operator || state === BotUserState.Unknown) {
      return {
        telegram_id: telegramId,
        state,
        operator_name: null,
        language: null,
      };
    }
    return {
      telegram_id: telegramId,
      state,
      operator_name: operator.fullName,
      language: operator.locale,
    };
  }

  /** 404 `NOT_FOUND` — аккаунт не привязан ни к одному оператору (бот логирует и продолжает). */
  async saveLanguage(telegramId: number, language: Locale): Promise<void> {
    if (!(await this.repository.updateLanguage(telegramId, language))) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
  }
}
