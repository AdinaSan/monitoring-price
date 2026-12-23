import { Injectable } from '@nestjs/common';
import { InvitationStatus, SystemParameterKey } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../../common/security/opaque-token';
import { addMs, Clock, MS_PER_HOUR } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import type { DbExecutor } from '../../database/database.types';
import { ParametersService } from '../parameters/parameters.service';
import { buildInvitationLink } from './invitation-link';
import {
  type InvitationRow,
  InvitationsRepository,
} from './invitations.repository';

/** Уникальный индекс «одно действующее приглашение на номер» (схема invitations). */
const ACTIVE_INVITATION_PER_PHONE = 'invitations_phone_active_uq';

/** Причина 503, если имя бота не задано: ссылку не из чего собрать. */
const BOT_USERNAME_MISSING = 'telegram_bot_username_not_configured';

export interface IssuedInvitation {
  invitation: InvitationRow;
  /** Ссылка с открытым токеном — отдаётся офису один раз, нигде не хранится. */
  link: string;
  ttlHours: number;
}

export interface IssueCommand {
  userId: string;
  phone: string;
  /** Кто выдал (сотрудник офиса). */
  actorId: string;
}

/** Действительное состояние: `active` с истёкшим сроком — уже `expired`, даже если фон не успел пометить. */
export function effectiveInvitationStatus(
  invitation: Pick<InvitationRow, 'status' | 'expiresAt'>,
  now: Date,
): InvitationStatus {
  return invitation.status === InvitationStatus.Active &&
    invitation.expiresAt <= now
    ? InvitationStatus.Expired
    : invitation.status;
}

/** Нарушение «одно действующее приглашение на номер» → 409, остальное — как есть. */
function activeInvitationError(error: unknown): unknown {
  return uniqueViolationConstraint(error) === ACTIVE_INVITATION_PER_PHONE
    ? new DomainException(
        ErrorCode.INVITATION_ALREADY_ACTIVE,
        { field: 'phone' },
        { cause: error },
      )
    : error;
}

/**
 * Ссылки-приглашения операторов (BE-1.11): выпуск одноразового токена со сроком из параметров,
 * погашение действующей ссылки при перевыпуске, отзыве и отвязке. Токен в БД — только SHA-256.
 */
@Injectable()
export class InvitationsService {
  constructor(
    private readonly repository: InvitationsRepository,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  /** Выпустить приглашение. Действующее приглашение пользователя должно быть погашено заранее (`retireActive`). */
  async issue(
    command: IssueCommand,
    executor?: DbExecutor,
  ): Promise<IssuedInvitation> {
    const botUsername = this.botUsername();
    const ttlHours = await this.ttlHours();
    const token = generateOpaqueToken();
    try {
      const invitation = await this.repository.insert(
        {
          userId: command.userId,
          phone: command.phone,
          tokenHash: hashOpaqueToken(token),
          expiresAt: addMs(this.clock.now(), ttlHours * MS_PER_HOUR),
          createdBy: command.actorId,
          updatedBy: command.actorId,
        },
        executor,
      );
      return {
        invitation,
        link: buildInvitationLink(botUsername, token),
        ttlHours,
      };
    } catch (error: unknown) {
      throw activeInvitationError(error);
    }
  }

  /**
   * Погасить действующие приглашения пользователя: непросроченное → `revoked`, просроченное → `expired`.
   * Возвращает погашенные (до изменения), чтобы вызывающий записал журнал.
   */
  async retireActive(
    userId: string,
    actorId: string | null,
    executor?: DbExecutor,
  ): Promise<InvitationRow[]> {
    const now = this.clock.now();
    const active = await this.repository.lockActiveForUser(userId, executor);
    for (const invitation of active) {
      await this.repository.retire(
        invitation.id,
        {
          status:
            effectiveInvitationStatus(invitation, now) ===
            InvitationStatus.Expired
              ? InvitationStatus.Expired
              : InvitationStatus.Revoked,
          at: now,
          by: actorId,
        },
        executor,
      );
    }
    return active;
  }

  /**
   * Офис исправил номер оператора: действующая ссылка остаётся, но сверяться будет новый номер.
   * 409 `INVITATION_ALREADY_ACTIVE` — на новый номер уже есть действующее приглашение.
   */
  async changePhone(
    userId: string,
    phone: string,
    actorId: string,
    executor: DbExecutor,
  ): Promise<void> {
    try {
      await this.repository.updateActivePhone(userId, phone, actorId, executor);
    } catch (error: unknown) {
      throw activeInvitationError(error);
    }
  }

  /** Последнее приглашение каждого пользователя (без токена — его нет в БД). */
  latestByUser(userIds: readonly string[]) {
    return this.repository.latestByUser(userIds);
  }

  ttlHours(): Promise<number> {
    return this.parameters.getInteger(SystemParameterKey.InvitationTtlHours);
  }

  private botUsername(): string {
    const username = this.config.get('TELEGRAM_BOT_USERNAME');
    if (username === undefined) {
      throw new DomainException(ErrorCode.SERVICE_UNAVAILABLE, {
        reason: BOT_USERNAME_MISSING,
      });
    }
    return username;
  }
}
