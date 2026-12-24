import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import type { RegionScope } from '../access/region-scope';
import { toStatusCounts } from '../waves/queries/waves.mapper';
import { DashboardNowRepository } from './dashboard-now.repository';
import { daysLeft, nowCounters } from './domain/now-counters';
import { statusMap } from './domain/progress';
import type { DashboardNow, DashboardNowQuery } from './dto/dashboard-now.dto';

/** «Что сделать сегодня»: счётчики плиток и идущие сборы, без выбора недели. */
@Injectable()
export class DashboardNowService {
  constructor(
    private readonly repository: DashboardNowRepository,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async now(
    query: DashboardNowQuery,
    scope: RegionScope,
  ): Promise<DashboardNow> {
    if (query.region_id !== undefined) scope.assertRegion(query.region_id);
    const visibility = { scope, regionId: query.region_id };
    const now = this.clock.now();
    const timeZone = this.config.get('APP_TZ');
    const waves = await this.repository.waves(visibility);
    const ids = waves.map((wave) => wave.id);
    const [tasks, attention] = await Promise.all([
      this.repository.tasks(ids, visibility),
      this.repository.attentionRows(ids, visibility),
    ]);
    const deadlines = new Map(
      waves.map((wave) => [wave.id, daysLeft(wave, now, timeZone)]),
    );
    return {
      server_time: now.toISOString(),
      region_id: query.region_id ?? null,
      ...nowCounters({ tasks, attention, deadlines }),
      collections: waves.map((wave) => {
        const own = tasks.filter((task) => task.waveId === wave.id);
        return {
          wave_id: wave.id,
          basket: wave.basket,
          starts_at: wave.startsAt.toISOString(),
          ends_at: wave.endsAt.toISOString(),
          status: wave.status,
          days_left: deadlines.get(wave.id) ?? null,
          tasks: toStatusCounts(
            statusMap(own.map(({ status }) => ({ status, tasks: 1 }))),
          ),
        };
      }),
    };
  }
}
