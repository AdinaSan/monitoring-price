import { Injectable } from '@nestjs/common';
import {
  AccessEventType,
  InvitationStatus,
  SystemParameterKey,
} from '../../common/enums';
import { normalizePhone } from '../../common/phone/phone';
import { hashOpaqueToken } from '../../common/security/opaque-token';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { AccessJournalService } from '../access-journal/access-journal.service';
import { LoginDeniedNotifier } from '../office-mail/triggers/login-denied.notifier';
import { InvitationsRepository } from '../invitations/invitations.repository';
import { ParametersService } from '../parameters/parameters.service';
import {
  type ActivationDecision,
  ActivationDecisionKind,
  decideActivation,
} from './activation-decision';
import { ActivationStatus, InviteRejectionReason } from './bot-internal.enums';
import { BotInternalRepository } from './bot-internal.repository';
import type {
  ActivationRequest,
  ActivationResult,
} from './dto/bot-internal.dto';

type Found = NonNullable<
  Awaited<ReturnType<InvitationsRepository['findByTokenHash']>>
>;

const REJECTION_REASON = {
  [ActivationDecisionKind.Used]: InviteRejectionReason.Used,
  [ActivationDecisionKind.Revoked]: InviteRejectionReason.OperatorDisabled,
} as const;

const NOT_ACTIVATED = {
  operator_name: null,
  wave: null,
  language: null,
} as const;

const STATUS_BY_DECISION: Record<ActivationDecisionKind, ActivationStatus> = {
  [ActivationDecisionKind.Activate]: ActivationStatus.Activated,
  [ActivationDecisionKind.AlreadyActivated]: ActivationStatus.Activated,
  [ActivationDecisionKind.PhoneMismatch]: ActivationStatus.PhoneMismatch,
  [ActivationDecisionKind.Expired]: ActivationStatus.InvitationExpired,
  [ActivationDecisionKind.Used]: ActivationStatus.InvitationUsed,
  [ActivationDecisionKind.Revoked]: ActivationStatus.Revoked,
};

/**
 * Активация оператора ботом (BE-1.12): ссылка + номер из Telegram. Одна транзакция с блокировкой
 * строки приглашения — параллельные повторы бота выполняются по очереди. Идемпотентна по
 * (токен, telegram_id): повтор после успеха — снова `activated`, после «номер не совпал» — снова
 * `phone_mismatch`, без новых записей журнала.
 */
@Injectable()
export class BotActivationService {
  constructor(
    private readonly repository: BotInternalRepository,
    private readonly invitations: InvitationsRepository,
    private readonly journal: AccessJournalService,
    private readonly parameters: ParametersService,
    private readonly loginDenied: LoginDeniedNotifier,
    private readonly clock: Clock,
  ) {}

  async activate(request: ActivationRequest): Promise<ActivationResult> {
    const phone = normalizePhone(request.phone);
    const now = this.clock.now();
    const outcome = await this.repository.transaction(async (tx) => {
      const found = await this.invitations.findByTokenHash(
        hashOpaqueToken(request.token),
        tx,
        true,
      );
      const decision = decideActivation({
        invitation: found?.invitation,
        user: found?.user,
        telegramId: request.telegram_id,
        phone,
        now,
        mismatchAlreadyRecorded: await this.mismatchRecorded(
          found,
          request.telegram_id,
          tx,
        ),
        telegramHolder: found
          ? await this.repository.findTelegramHolder(
              request.telegram_id,
              found.user.id,
              tx,
            )
          : undefined,
      });
      await this.apply(decision, found, request, phone ?? request.phone, tx);
      return { decision, found };
    });
    return this.toResult(outcome.decision, outcome.found, request);
  }

  private async apply(
    decision: ActivationDecision,
    found: Found | undefined,
    request: ActivationRequest,
    phone: string,
    tx: DbExecutor,
  ): Promise<void> {
    const now = this.clock.now();
    const base = {
      userId: found?.user.id ?? null,
      invitationId: found?.invitation.id ?? null,
      telegramId: request.telegram_id,
    };
    switch (decision.kind) {
      case ActivationDecisionKind.Activate:
        if (!found) return;
        if (decision.releaseTelegramFrom !== null) {
          await this.repository.releaseTelegram(
            decision.releaseTelegramFrom,
            tx,
          );
        }
        await this.repository.activate(
          found.user.id,
          request.telegram_id,
          request.language,
          tx,
        );
        await this.invitations.markUsed(
          found.invitation.id,
          now,
          request.telegram_id,
          tx,
        );
        await this.journal.record(
          { ...base, event: AccessEventType.Activated, phone },
          tx,
        );
        return;
      case ActivationDecisionKind.PhoneMismatch: {
        if (!decision.record || !found) return;
        const revoke = await this.parameters.getBoolean(
          SystemParameterKey.InvitationRevokeOnPhoneMismatch,
        );
        if (revoke) {
          await this.invitations.retire(
            found.invitation.id,
            { status: InvitationStatus.Revoked, at: now, by: null },
            tx,
          );
        }
        await this.loginDenied.notify(
          {
            operatorId: found.user.id,
            operatorName: found.user.fullName,
            invitationId: found.invitation.id,
            invitedPhone: found.invitation.phone,
            phone,
            telegramId: request.telegram_id,
          },
          tx,
        );
        await this.journal.record(
          {
            ...base,
            event: AccessEventType.PhoneMismatch,
            phone,
            details: {
              invitation_revoked: revoke,
              telegram_in_use: decision.telegramInUse,
            },
          },
          tx,
        );
        return;
      }
      case ActivationDecisionKind.Expired:
        if (decision.markExpired && found) {
          await this.invitations.retire(
            found.invitation.id,
            { status: InvitationStatus.Expired, at: now, by: null },
            tx,
          );
        }
        await this.journal.record(
          {
            ...base,
            event: AccessEventType.InviteRejected,
            details: { reason: decision.reason },
          },
          tx,
        );
        return;
      case ActivationDecisionKind.Used:
      case ActivationDecisionKind.Revoked:
        await this.journal.record(
          {
            ...base,
            event: AccessEventType.InviteRejected,
            details: { reason: REJECTION_REASON[decision.kind] },
          },
          tx,
        );
        return;
      case ActivationDecisionKind.AlreadyActivated:
        return;
    }
  }

  private async toResult(
    decision: ActivationDecision,
    found: Found | undefined,
    request: ActivationRequest,
  ): Promise<ActivationResult> {
    const status = STATUS_BY_DECISION[decision.kind];
    if (status !== ActivationStatus.Activated || !found) {
      return { status, ...NOT_ACTIVATED };
    }
    return {
      status,
      operator_name: found.user.fullName,
      wave: await this.repository.currentWaveNumber(this.clock.now()),
      language:
        decision.kind === ActivationDecisionKind.Activate
          ? request.language
          : found.user.locale,
    };
  }

  /** Только для погашенной ссылки: был ли уже «номер не совпал» с этого аккаунта (повтор бота). */
  private async mismatchRecorded(
    found: Found | undefined,
    telegramId: number,
    tx: DbExecutor,
  ): Promise<boolean> {
    if (found?.invitation.status !== InvitationStatus.Revoked) {
      return false;
    }
    return this.journal.hasEvent(
      found.invitation.id,
      AccessEventType.PhoneMismatch,
      telegramId,
      tx,
    );
  }
}
