import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { PriceChangesService } from '../../common/price-changes.service';
import { categoryRef } from '../../dto/widget-common.dto';
import { topRisers } from '../../domain/price-changes';
import { WidgetEmptyReason, WidgetType } from '../../widget.enums';
import type { TopRisersQuery, TopRisersWidgetData } from './top-risers.dto';

/** «Самые подорожавшие» (BE-7.04): топ SKU по росту цены в тех же маркетах. */
@Injectable()
export class TopRisersWidget {
  constructor(private readonly prices: PriceChangesService) {}

  async load(
    query: TopRisersQuery,
    scope: RegionScope,
  ): Promise<TopRisersWidgetData> {
    const { selected, changes, emptyReason } = await this.prices.changes(
      query,
      scope,
    );
    const items = topRisers(changes, query.limit);
    return {
      type: WidgetType.TopRisers,
      empty_reason:
        emptyReason ??
        (items.length === 0 ? WidgetEmptyReason.NoPriceRise : null),
      wave: selected.wave,
      compare: query.compare,
      items: items.map((change) => ({
        sku: change.sku,
        category: categoryRef(change.category),
        previous_price: change.previousPrice,
        current_price: change.currentPrice,
        change_percent: change.changePercent,
        stores: change.stores,
      })),
    };
  }
}
