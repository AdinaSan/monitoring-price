import { Injectable } from '@nestjs/common';
import { NotificationEvent, SystemParameterKey } from '../../../common/enums';
import { AppConfigService } from '../../../config/app-config.service';
import { regionScopeKindOf } from '../../access/permission-matrix';
import { isOfficeRole, RegionScopeKind } from '../../access/permission.enum';
import { ParametersService } from '../../parameters/parameters.service';
import { wallClockOf } from '../../waves/schedule/time-zone';
import { AdminLinks } from '../admin-links';
import { ADMIN_PATHS } from '../office-mail.constants';
import { OfficeMailEnqueuer } from '../office-mail.enqueuer';
import {
  type OfficeRecipient,
  OfficeRecipientsRepository,
} from '../office-recipients.repository';
import {
  type RegionBacklog,
  ReviewBacklogRepository,
} from './review-backlog.repository';

const MINUTES_PER_HOUR = 60;
const REGION_SEPARATOR = ', ';

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Утренняя сводка «строки ждут проверки» (BE-4.11): после `review_digest_email_time` (10:00,
 * APP_TZ) — одно письмо в день каждому, у кого в его регионах есть маркеты «Собрано».
 * Тик частый: после отправки за день повторы отсекает ключ `<событие>:<дата>:<пользователь>`,
 * а внутри процесса — запомненная дата.
 */
@Injectable()
export class ReviewDigestScheduler {
  private doneForDate: string | null = null;

  constructor(
    private readonly backlog: ReviewBacklogRepository,
    private readonly recipients: OfficeRecipientsRepository,
    private readonly mail: OfficeMailEnqueuer,
    private readonly parameters: ParametersService,
    private readonly links: AdminLinks,
    private readonly config: AppConfigService,
  ) {}

  async run(now: Date): Promise<number> {
    const wall = wallClockOf(now, this.config.get('APP_TZ'));
    const date = `${String(wall.year)}-${pad(wall.month)}-${pad(wall.day)}`;
    if (this.doneForDate === date) return 0;
    const [hour, minute] = (
      await this.parameters.getString(SystemParameterKey.ReviewDigestEmailTime)
    )
      .split(':')
      .map(Number);
    const due = (hour ?? 0) * MINUTES_PER_HOUR + (minute ?? 0);
    if (wall.hour * MINUTES_PER_HOUR + wall.minute < due) return 0;
    const sent = await this.send(
      date,
      `${pad(wall.day)}.${pad(wall.month)}.${String(wall.year)}`,
    );
    this.doneForDate = date;
    return sent;
  }

  private async send(dateKey: string, dateLabel: string): Promise<number> {
    const backlog = await this.backlog.byRegion();
    if (backlog.length === 0) return 0;
    const recipients = await this.recipients.find(
      NotificationEvent.RowsPendingReview,
      {
        regionIds: backlog.map((item) => item.regionId),
      },
    );
    let sent = 0;
    for (const recipient of recipients) {
      const mine = await this.backlogOf(recipient, backlog);
      if (mine.length === 0) continue;
      sent += await this.mail.enqueue({
        event: NotificationEvent.RowsPendingReview,
        scope: { userIds: [recipient.id] },
        objectKey: dateKey,
        values: (locale) => ({
          date: dateLabel,
          markets: String(
            mine.reduce((total, item) => total + item.markets, 0),
          ),
          rows: String(mine.reduce((total, item) => total + item.rows, 0)),
          regions: mine.map((item) => item.name[locale]).join(REGION_SEPARATOR),
          link: this.links.to(ADMIN_PATHS.review),
        }),
      });
    }
    return sent;
  }

  /** Сводка по регионам сотрудника; роли «все регионы» видят всё. */
  private async backlogOf(
    recipient: OfficeRecipient,
    backlog: readonly RegionBacklog[],
  ): Promise<RegionBacklog[]> {
    if (
      isOfficeRole(recipient.role) &&
      regionScopeKindOf(recipient.role) === RegionScopeKind.All
    ) {
      return [...backlog];
    }
    const own = new Set(await this.recipients.regionIdsOf(recipient.id));
    return backlog.filter((item) => own.has(item.regionId));
  }
}
