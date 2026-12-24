import { Injectable } from '@nestjs/common';
import type { SkuSetsOverview } from './dto/sku-sets.dto';
import { SKU_SETS } from './sku-sets';
import { type SkuReadiness, SkuSetsRepository } from './sku-sets.repository';

/** Наборы SKU (Q-61): сколько товаров и скольким не хватает цены или продаж. */
@Injectable()
export class SkuSetsService {
  constructor(private readonly repository: SkuSetsRepository) {}

  async overview(): Promise<SkuSetsOverview> {
    const [items, withoutSet] = await Promise.all([
      Promise.all(
        SKU_SETS.map(async (set) => {
          const row = await this.repository.readinessOfSet(set);
          return {
            set,
            skus_count: row.total,
            without_price_count: row.withoutPrice,
            without_sales_count: row.withoutSales,
          };
        }),
      ),
      this.repository.countWithoutSet(),
    ]);
    return { items, without_set_count: withoutSet };
  }

  /** Готовность всех SKU, которые входят хотя бы в один набор. */
  readinessOfAnySet(): Promise<SkuReadiness> {
    return this.repository.readinessOfAnySet();
  }
}
