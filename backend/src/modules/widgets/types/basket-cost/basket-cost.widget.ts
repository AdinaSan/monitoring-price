import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { weekKey } from '../../../analytics/domain/period-weeks';
import { toWeekRefDto } from '../../../analytics/dto/period.dto';
import {
  periodWaveIds,
  WavePeriodsService,
} from '../../../analytics/wave-periods.service';
import { BasketCostRepository } from '../../common/basket-cost.repository';
import { basketCosts } from '../../domain/basket-cost';
import { WidgetType } from '../../widget.enums';
import type { BasketCostQuery, BasketCostWidgetData } from './basket-cost.dto';

/** «Стоимость корзины» (BE-7.04): сумма медиан цен SKU по волнам каждой корзины. */
@Injectable()
export class BasketCostWidget {
  constructor(
    private readonly periods: WavePeriodsService,
    private readonly repository: BasketCostRepository,
  ) {}

  async load(
    query: BasketCostQuery,
    scope: RegionScope,
  ): Promise<BasketCostWidgetData> {
    const period = await this.periods.resolve(
      {
        weeks: query.weeks,
        regionId: query.region_id,
        basketId: query.basket_id,
      },
      scope,
    );
    const waveIds = periodWaveIds(period);
    const [medians, totals, baskets] = await Promise.all([
      this.repository.waveMedians(waveIds, period.visibility),
      this.repository.itemCounts(waveIds),
      this.repository.baskets([
        ...new Set(period.waves.map((wave) => wave.basketId)),
      ]),
    ]);
    const costs = basketCosts(
      medians.map((median) => ({ ...median, group: median.waveId })),
    );
    return {
      type: WidgetType.BasketCost,
      weeks: period.weeks.map(toWeekRefDto),
      baskets: baskets.map((basket) => {
        const byWeek = new Map(
          period.waves
            .filter((wave) => wave.basketId === basket.id)
            .map((wave) => [weekKey(wave), wave.id]),
        );
        return {
          basket,
          points: period.weeks.map((week) => {
            const waveId = byWeek.get(weekKey(week));
            if (waveId === undefined) return null;
            const cost = costs.get(waveId);
            return {
              cost: cost?.cost ?? null,
              skus_found: cost?.skusFound ?? 0,
              skus_total: totals.get(waveId) ?? 0,
            };
          }),
        };
      }),
    };
  }
}
