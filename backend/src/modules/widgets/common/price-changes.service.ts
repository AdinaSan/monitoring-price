import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../access/region-scope';
import { changesEmptyReason } from '../domain/empty-reason';
import { mergeSkuChanges, type SkuChange } from '../domain/price-changes';
import {
  representativeWave,
  representativeWaves,
} from '../domain/representative-wave';
import type { PriceComparison, WidgetEmptyReason } from '../widget.enums';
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
  ): Promise<{
    selected: WidgetWaves;
    changes: SkuChange[];
    /** Почему изменений нет; `null` — есть. */
    emptyReason: WidgetEmptyReason | null;
  }> {
    const selected = await this.waves.resolve(request, scope);
    const { visibility } = selected;
    const priced = await this.priced.pricedAmong(
      waveIdsOf(selected),
      visibility,
    );
    const compared = representativeWaves(selected.waves, priced).filter(
      (wave) => priced.has(wave.id),
    );
    let comparable = 0;
    const aggregates = await Promise.all(
      compared.map(async (wave) => {
        const candidates = await this.repository.comparisonCandidates(
          { ...wave, basketId: wave.basket.id },
          request.compare,
        );
        const earlier = await this.priced.pricedAmong(
          candidates.map((candidate) => candidate.id),
          visibility,
        );
        const previous = representativeWave(candidates, earlier);
        if (previous === undefined || !earlier.has(previous.id)) return [];
        comparable += 1;
        return this.repository.skuPairs(
          wave.id,
          previous.id,
          visibility,
          request.category_id,
        );
      }),
    );
    const changes = mergeSkuChanges(aggregates.flat());
    const emptyReason = changesEmptyReason({
      collections: selected.waves.length,
      priced: priced.size,
      comparable,
      changes: changes.length,
      byCategory: request.category_id !== undefined,
    });
    return { selected, changes, emptyReason };
  }
}
