import { Injectable } from '@nestjs/common';
import { NotificationEvent } from '../../../common/enums';
import type { DbExecutor } from '../../../database/database.types';
import { AdminLinks } from '../admin-links';
import { ADMIN_PATHS } from '../office-mail.constants';
import { OfficeMailEnqueuer } from '../office-mail.enqueuer';
import { OfficeRecipientsRepository } from '../office-recipients.repository';

export interface LoginDenied {
  operatorId: string;
  operatorName: string;
  invitationId: string;
  invitedPhone: string;
  /** Номер, которым поделились в Telegram. */
  phone: string;
  telegramId: number;
}

/**
 * Письмо «оператору отказано во входе» (ТЗ §11: номер не совпал с приглашением): менеджерам
 * регионов оператора и суперадмину. Вызывается в транзакции активации, один раз на
 * пару «приглашение — Telegram».
 */
@Injectable()
export class LoginDeniedNotifier {
  constructor(
    private readonly mail: OfficeMailEnqueuer,
    private readonly recipients: OfficeRecipientsRepository,
    private readonly links: AdminLinks,
  ) {}

  async notify(denied: LoginDenied, tx: DbExecutor): Promise<number> {
    const regionIds = await this.recipients.regionIdsOf(denied.operatorId, tx);
    return this.mail.enqueue(
      {
        event: NotificationEvent.OperatorLoginDenied,
        scope: { regionIds },
        objectKey: `${denied.invitationId}:${String(denied.telegramId)}`,
        values: () => ({
          operator: denied.operatorName,
          phone: denied.phone,
          invited_phone: denied.invitedPhone,
          link: this.links.to(ADMIN_PATHS.operators),
        }),
      },
      tx,
    );
  }
}
