import { Injectable } from '@nestjs/common';
import type { WaveVisibility } from '../../wave-weeks/wave-weeks.repository';
import { WidgetEmptyReason } from '../widget.enums';
import { PricedWavesRepository } from './priced-waves.repository';

export interface EmptyCheck {
  waveIds: readonly string[];
  visibility: WaveVisibility;
  /** Есть ли что показать; `true` — причины нет. */
  hasData: boolean;
}

/** Причина пустого ценового виджета: нет сборов, нет цен или нет выбранного среди цен. */
@Injectable()
export class EmptyReasonService {
  constructor(private readonly priced: PricedWavesRepository) {}

  async of({
    waveIds,
    visibility,
    hasData,
  }: EmptyCheck): Promise<WidgetEmptyReason | null> {
    if (hasData) return null;
    if (waveIds.length === 0) return WidgetEmptyReason.NoCollections;
    const priced = await this.priced.pricedAmong(waveIds, visibility);
    return priced.size === 0
      ? WidgetEmptyReason.NoPrices
      : WidgetEmptyReason.NoSelectionData;
  }
}
