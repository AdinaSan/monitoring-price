import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { RegionsService } from '../../../regions/regions.service';
import { BasketCostRepository } from '../../common/basket-cost.repository';
import {
  waveIdsOf,
  WidgetWavesService,
} from '../../common/widget-waves.service';
import { commonBasketCost } from '../../domain/basket-cost';
import { waveEntry } from '../../dto/wave-entry.dto';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type {
  RegionComparisonQuery,
  RegionComparisonWidgetData,
} from './region-comparison.dto';

/** «Сравнение регионов» (BE-7.04): стоимость корзины по регионам на общих SKU. */
@Injectable()
export class RegionComparisonWidget {
  constructor(
    private readonly waves: WidgetWavesService,
    private readonly repository: BasketCostRepository,
    private readonly regions: RegionsService,
    private readonly empty: EmptyReasonService,
  ) {}

  async load(
    query: RegionComparisonQuery,
    scope: RegionScope,
  ): Promise<RegionComparisonWidgetData> {
    const selected = await this.waves.resolve(query, scope);
    const medians = await this.repository.regionMedians(
      waveIdsOf(selected),
      selected.visibility,
    );
    const regions = new Map(
      (
        await this.regions.findExisting([
          ...new Set(medians.map((median) => median.regionId)),
        ])
      ).map((region) => [region.id, region]),
    );
    const emptyReason = await this.empty.of({
      waveIds: waveIdsOf(selected),
      visibility: selected.visibility,
      hasData: medians.length > 0,
    });
    return {
      type: WidgetType.RegionComparison,
      empty_reason: emptyReason,
      wave: selected.wave,
      baskets: selected.waves.map((wave) => {
        const comparison = commonBasketCost(
          medians
            .filter((median) => median.waveId === wave.id)
            .map((median) => ({ ...median, group: median.regionId })),
        );
        return {
          basket: wave.basket,
          ...waveEntry(wave),
          common_skus: comparison.commonSkus,
          regions: [...comparison.groups]
            .flatMap(([regionId, cost]) => {
              const region = regions.get(regionId);
              return region === undefined
                ? []
                : [
                    {
                      region,
                      cost: cost.commonCost,
                      cost_all_found: cost.cost,
                      skus_found: cost.skusFound,
                    },
                  ];
            })
            .sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0)),
        };
      }),
    };
  }
}
