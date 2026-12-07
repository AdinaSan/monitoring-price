import { Injectable } from '@nestjs/common';
import { Clock, MS_PER_SECOND } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { BotStatusRepository } from './bot-status.repository';
import type { BotStatus } from './dto/bot-status.dto';

/** Heartbeat бота и вычисление «онлайн» по порогу (BOT-4.06). */
@Injectable()
export class BotStatusService {
  constructor(
    private readonly repository: BotStatusRepository,
    private readonly clock: Clock,
    private readonly config: AppConfigService,
  ) {}

  heartbeat(): Promise<void> {
    return this.repository.touch(this.clock.now());
  }

  async status(): Promise<BotStatus> {
    const thresholdSeconds = this.config.get('BOT_ONLINE_THRESHOLD_SECONDS');
    const lastSeen = await this.repository.lastSeenAt();
    const online =
      lastSeen !== null &&
      this.clock.now().getTime() - lastSeen.getTime() <=
        thresholdSeconds * MS_PER_SECOND;
    return {
      online,
      last_seen_at: lastSeen?.toISOString() ?? null,
      threshold_seconds: thresholdSeconds,
    };
  }
}
