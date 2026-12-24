import { Injectable } from '@nestjs/common';
import { SkuSetsService } from '../skus/sku-sets.service';
import type { SkuPricingStatus } from './dto/sku-pricing-status.dto';
import { SkuSalesRepository } from './sku-sales.repository';
import { SkuStorePricesRepository } from './sku-store-prices.repository';

/** Свежесть цен и продаж и чего не хватает SKU из наборов (Q-61). */
@Injectable()
export class SkuPricingStatusService {
  constructor(
    private readonly prices: SkuStorePricesRepository,
    private readonly sales: SkuSalesRepository,
    private readonly sets: SkuSetsService,
  ) {}

  async status(): Promise<SkuPricingStatus> {
    const [prices, sales, readiness] = await Promise.all([
      this.prices.totals(),
      this.sales.totals(),
      this.sets.readinessOfAnySet(),
    ]);
    return {
      prices_updated_at: prices.updatedAt?.toISOString() ?? null,
      prices_count: prices.count,
      sales_updated_at: sales.updatedAt?.toISOString() ?? null,
      sales_count: sales.count,
      skus_with_set_count: readiness.total,
      without_price_count: readiness.withoutPrice,
      without_sales_count: readiness.withoutSales,
    };
  }
}
