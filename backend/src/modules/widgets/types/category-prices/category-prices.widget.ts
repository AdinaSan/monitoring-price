import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { PriceChangesService } from '../../common/price-changes.service';
import { categoryRef } from '../../dto/widget-common.dto';
import { categoryChanges } from '../../domain/price-changes';
import { WidgetType } from '../../widget.enums';
import type {
  CategoryPricesQuery,
  CategoryPricesWidgetData,
} from './category-prices.dto';

/** «Цены по категориям» (BE-7.04): средний рост цен SKU по категориям. */
@Injectable()
export class CategoryPricesWidget {
  constructor(private readonly prices: PriceChangesService) {}

  async load(
    query: CategoryPricesQuery,
    scope: RegionScope,
  ): Promise<CategoryPricesWidgetData> {
    const { selected, changes, emptyReason } = await this.prices.changes(
      query,
      scope,
    );
    return {
      type: WidgetType.CategoryPrices,
      empty_reason: emptyReason,
      wave: selected.wave,
      compare: query.compare,
      categories: categoryChanges(changes).map((change) => ({
        category: categoryRef(change.category),
        skus: change.skus,
        change_percent: change.changePercent,
        rising: change.rising,
        falling: change.falling,
      })),
    };
  }
}
