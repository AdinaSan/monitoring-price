import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { chainRef } from '../../../analytics/dto/analytics-refs.dto';
import { toWeekRefDto } from '../../../analytics/dto/period.dto';
import { promoGrid } from '../../../promo-history/domain/promo-grid';
import { toPromoEpisodeDto } from '../../../promo-history/dto/promo-episode.dto';
import { toPromoSummaryDto } from '../../../promo-history/dto/promo-summary.dto';
import { PromoHistoryService } from '../../../promo-history/promo-history.service';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type {
  CompetitorPromosQuery,
  CompetitorPromosWidgetData,
} from './competitor-promos.dto';

/** «Промо конкурентов по SKU» (BE-7.04): сетка акций, частота и последние эпизоды (BE-7.03). */
@Injectable()
export class CompetitorPromosWidget {
  constructor(
    private readonly history: PromoHistoryService,
    private readonly empty: EmptyReasonService,
  ) {}

  async load(
    query: CompetitorPromosQuery,
    scope: RegionScope,
  ): Promise<CompetitorPromosWidgetData> {
    const analysis = await this.history.analyse(
      {
        skuId: query.sku_id,
        regionId: query.region_id,
        chainId: query.chain_id,
        weeks: query.weeks,
      },
      scope,
    );
    const emptyReason = await this.empty.of({
      waveIds: analysis.waveIds,
      visibility: analysis.visibility,
      hasData: analysis.observations.length > 0,
    });
    return {
      type: WidgetType.CompetitorPromos,
      empty_reason: emptyReason,
      sku: analysis.sku,
      weeks: analysis.weeks.map(toWeekRefDto),
      grid: promoGrid(analysis.observations, analysis.weeks).map((row) => ({
        chain: chainRef(row.chain),
        cells: row.cells,
      })),
      summary: toPromoSummaryDto(analysis.frequency),
      episodes: analysis.episodes.slice(0, query.limit).map(toPromoEpisodeDto),
      episodes_total: analysis.episodes.length,
    };
  }
}
