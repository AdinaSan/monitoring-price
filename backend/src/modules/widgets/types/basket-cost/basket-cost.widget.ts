import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { weekKey } from '../../../analytics/domain/period-weeks';
import { toWeekRefDto } from '../../../analytics/dto/period.dto';
import {
  periodWaveIds,
  WavePeriodsService,
} from '../../../analytics/wave-periods.service';
import type { PeriodWave } from '../../../analytics/wave-periods.repository';
import { BasketCostRepository } from '../../common/basket-cost.repository';
import { basketCosts } from '../../domain/basket-cost';
import { representativeWave } from '../../domain/representative-wave';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type { BasketCostQuery, BasketCostWidgetData } from './basket-cost.dto';

/**
 * «Стоимость корзины» (BE-7.04): сумма медиан цен SKU по сборам каждой корзины.
 * Из нескольких сборов недели в точку идёт последний, у которого есть стоимость.
 */
@Injectable()
export class BasketCostWidget {
  constructor(
    private readonly periods: WavePeriodsService,
    private readonly repository: BasketCostRepository,
    private readonly empty: EmptyReasonService,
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
    const withCost = new Set(costs.keys());
    const emptyReason = await this.empty.of({
      waveIds,
      visibility: period.visibility,
      hasData: withCost.size > 0,
    });
    return {
      type: WidgetType.BasketCost,
      empty_reason: emptyReason,
      weeks: period.weeks.map(toWeekRefDto),
      baskets: baskets.map((basket) => {
        const byWeek = new Map<string, PeriodWave[]>();
        for (const wave of period.waves) {
          if (wave.basketId !== basket.id) continue;
          const key = weekKey(wave);
          byWeek.set(key, [...(byWeek.get(key) ?? []), wave]);
        }
        return {
          basket,
          points: period.weeks.map((week) => {
            const wave = representativeWave(
              byWeek.get(weekKey(week)) ?? [],
              withCost,
            );
            if (wave === undefined) return null;
            const cost = costs.get(wave.id);
            return {
              cost: cost?.cost ?? null,
              skus_found: cost?.skusFound ?? 0,
              skus_total: totals.get(wave.id) ?? 0,
            };
          }),
        };
      }),
    };
  }
}
