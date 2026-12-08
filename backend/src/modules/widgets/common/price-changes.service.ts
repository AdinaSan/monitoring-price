import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../access/region-scope';
import { mergeSkuChanges, type SkuChange } from '../domain/price-changes';
import type { PriceComparison } from '../widget.enums';
import { PriceChangesRepository } from './price-changes.repository';
import {
  type WidgetWaveRequest,
  type WidgetWaves,
  WidgetWavesService,
} from './widget-waves.service';

export interface PriceChangesRequest extends WidgetWaveRequest {
  compare: PriceComparison;
  category_id?: string;
}

/**
 * Изменения цен SKU за выбранную неделю (BE-7.04): каждая волна недели сравнивается с волной
 * той же корзины (прошлой или месяцем раньше); корзины без волны сравнения пропускаются.
 */
@Injectable()
export class PriceChangesService {
  constructor(
    private readonly waves: WidgetWavesService,
    private readonly repository: PriceChangesRepository,
  ) {}

  async changes(
    request: PriceChangesRequest,
    scope: RegionScope,
  ): Promise<{ selected: WidgetWaves; changes: SkuChange[] }> {
    const selected = await this.waves.resolve(request, scope);
    const aggregates = await Promise.all(
      selected.waves.map(async (wave) => {
        const previousId = await this.repository.comparisonWaveId(
          { id: wave.id, basketId: wave.basket.id, startsAt: wave.startsAt },
          request.compare,
        );
        return previousId === undefined
          ? []
          : this.repository.skuPairs(
              wave.id,
              previousId,
              selected.visibility,
              request.category_id,
            );
      }),
    );
    return { selected, changes: mergeSkuChanges(aggregates.flat()) };
  }
}
