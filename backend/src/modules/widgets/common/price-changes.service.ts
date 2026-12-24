import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../access/region-scope';
import { mergeSkuChanges, type SkuChange } from '../domain/price-changes';
import {
  representativeWave,
  representativeWaves,
} from '../domain/representative-wave';
import type { PriceComparison } from '../widget.enums';
import { PriceChangesRepository } from './price-changes.repository';
import { PricedWavesRepository } from './priced-waves.repository';
import {
  type WidgetWaveRequest,
  type WidgetWaves,
  waveIdsOf,
  WidgetWavesService,
} from './widget-waves.service';

export interface PriceChangesRequest extends WidgetWaveRequest {
  compare: PriceComparison;
  category_id?: string;
}

/**
 * Изменения цен SKU за выбранную неделю (BE-7.04): от каждой корзины берётся один сбор недели
 * (последний с ценами) и сравнивается со сбором той же корзины из более ранней недели (прошлой
 * или месяцем раньше); корзины без сбора сравнения пропускаются.
 */
@Injectable()
export class PriceChangesService {
  constructor(
    private readonly waves: WidgetWavesService,
    private readonly repository: PriceChangesRepository,
    private readonly priced: PricedWavesRepository,
  ) {}

  async changes(
    request: PriceChangesRequest,
    scope: RegionScope,
  ): Promise<{ selected: WidgetWaves; changes: SkuChange[] }> {
    const selected = await this.waves.resolve(request, scope);
    const { visibility } = selected;
    const compared = representativeWaves(
      selected.waves,
      await this.priced.pricedAmong(waveIdsOf(selected), visibility),
    );
    const aggregates = await Promise.all(
      compared.map(async (wave) => {
        const candidates = await this.repository.comparisonCandidates(
          { ...wave, basketId: wave.basket.id },
          request.compare,
        );
        const previous = representativeWave(
          candidates,
          await this.priced.pricedAmong(
            candidates.map((candidate) => candidate.id),
            visibility,
          ),
        );
        return previous === undefined
          ? []
          : this.repository.skuPairs(
              wave.id,
              previous.id,
              visibility,
              request.category_id,
            );
      }),
    );
    return { selected, changes: mergeSkuChanges(aggregates.flat()) };
  }
}
