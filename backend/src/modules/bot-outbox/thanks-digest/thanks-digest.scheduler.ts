import { Injectable, Logger } from '@nestjs/common';
import { BotOutboxType, SystemParameterKey } from '../../../common/enums';
import { AppConfigService } from '../../../config/app-config.service';
import { ParametersService } from '../../parameters/parameters.service';
import {
  localDateOf,
  startOfLocalDay,
  wallClockOf,
} from '../../waves/schedule/time-zone';
import { BotOutboxRepository } from '../bot-outbox.repository';
import { ThanksDigestRepository } from './thanks-digest.repository';

const MINUTES_PER_HOUR = 60;
const TIME_SEPARATOR = ':';

const pad = (value: number) => String(value).padStart(2, '0');

/** Ключ одного сообщения в день: повтор тика или второй инстанс не шлёт дубль. */
export const thanksDigestDedupKey = (date: string, userId: string) =>
  `thanks.digest:${date}:${userId}`;

/**
 * Сводка благодарностей (BE-4.08, BOT-4.04): после `thanks_digest_time` (19:00, APP_TZ) — одно
 * сообщение в день каждому оператору, которому офис сегодня сказал спасибо: сколько его строк
 * принято и сколько благодарностей. Без благодарностей — не пишем. Тик частый; повторы отсекает
 * `dedup_key` outbox и запомненная дата.
 */
@Injectable()
export class ThanksDigestScheduler {
  private readonly logger = new Logger(ThanksDigestScheduler.name);
  private doneForDate: string | null = null;

  constructor(
    private readonly feedback: ThanksDigestRepository,
    private readonly outbox: BotOutboxRepository,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
  ) {}

  async run(now: Date): Promise<number> {
    const timeZone = this.config.get('APP_TZ');
    const wall = wallClockOf(now, timeZone);
    const date = `${String(wall.year)}-${pad(wall.month)}-${pad(wall.day)}`;
    if (this.doneForDate === date) return 0;
    const [hour = 0, minute = 0] = (
      await this.parameters.getString(SystemParameterKey.ThanksDigestTime)
    )
      .split(TIME_SEPARATOR)
      .map(Number);
    if (
      wall.hour * MINUTES_PER_HOUR + wall.minute <
      hour * MINUTES_PER_HOUR + minute
    ) {
      return 0;
    }
    const dayStart = startOfLocalDay(localDateOf(now, timeZone), timeZone);
    const sent = await this.send(date, dayStart, now);
    this.doneForDate = date;
    return sent;
  }

  private async send(date: string, from: Date, to: Date): Promise<number> {
    const thanked = (await this.feedback.feedbackBetween(from, to)).filter(
      (item) => item.thanks > 0,
    );
    if (thanked.length === 0) return 0;
    const byOperator = new Map(thanked.map((item) => [item.operatorId, item]));
    const recipients = await this.outbox.recipients([...byOperator.keys()]);
    const created = await this.outbox.enqueue(
      recipients.flatMap((recipient) => {
        const item = byOperator.get(recipient.userId);
        if (item === undefined) return [];
        return [
          {
            type: BotOutboxType.ThanksDigest,
            userId: recipient.userId,
            dedupKey: thanksDigestDedupKey(date, recipient.userId),
            telegramId: recipient.telegramId,
            language: recipient.language,
            payload: { date, accepted: item.accepted, thanks: item.thanks },
          },
        ];
      }),
    );
    if (created > 0)
      this.logger.log(`Outbox: thanks.digest × ${String(created)}`);
    return created;
  }
}
