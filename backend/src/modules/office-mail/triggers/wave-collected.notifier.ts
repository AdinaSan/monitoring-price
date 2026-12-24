import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { MarketStatus, NotificationEvent } from '../../../common/enums';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import { AppConfigService } from '../../../config/app-config.service';
import { collectionPeriod } from '../../waves/schedule/collection-period';
import { AdminLinks } from '../admin-links';
import { ADMIN_PATHS } from '../office-mail.constants';
import { OfficeMailEnqueuer } from '../office-mail.enqueuer';
import { WaveProgressRepository } from './wave-progress.repository';

/** Маркет вышел из сбора: собран, утверждён или не собран по сроку. */
const DONE_STATUSES: ReadonlySet<MarketStatus> = new Set([
  MarketStatus.Collected,
  MarketStatus.Approved,
  MarketStatus.NotCollected,
]);

/**
 * Письмо «все маркеты сбора собраны» (BE-4.11; сбор в письме — корзина и даты, Q-61): когда в регионе не осталось маркетов «Не начат»,
 * «В работе», «На доработке», письмо уходит офису этого региона — один раз на волну и регион.
 */
@Injectable()
export class WaveCollectedNotifier implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WaveCollectedNotifier.name);
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly bus: DomainEventBus,
    private readonly waves: WaveProgressRepository,
    private readonly mail: OfficeMailEnqueuer,
    private readonly links: AdminLinks,
    private readonly config: AppConfigService,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.bus.subscribe((event) => this.onEvent(event));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }

  private async onEvent(event: DomainEvent): Promise<void> {
    if (
      event.type !== DomainEventType.TaskChanged ||
      !DONE_STATUSES.has(event.status)
    ) {
      return;
    }
    await this.check(event.waveId, event.regionId);
  }

  async check(waveId: string, regionId: string): Promise<number> {
    const progress = await this.waves.progress(waveId, regionId);
    if (progress.open > 0) return 0;
    const wave = await this.waves.describe(waveId, regionId);
    if (wave === undefined) {
      this.logger.warn(
        { waveId, regionId },
        'wave collected: wave or region not found',
      );
      return 0;
    }
    return this.mail.enqueue({
      event: NotificationEvent.WaveCollected,
      scope: { regionIds: [regionId] },
      objectKey: `${waveId}:${regionId}`,
      values: (locale) => ({
        wave: String(wave.number),
        period: collectionPeriod(
          wave.startsAt,
          wave.endsAt,
          locale,
          this.config.get('APP_TZ'),
        ),
        basket: wave.basket,
        region: wave.region[locale],
        collected: String(progress.collected),
        not_collected: String(progress.notCollected),
        link: this.links.to(ADMIN_PATHS.review),
      }),
    });
  }
}
