import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { sortSkuSets } from '../skus/sku-sets';
import type {
  ListSkuSalesQuery,
  SaveSkuSalesRequest,
  SkuSales,
} from './dto/sku-sales.dto';
import { type SkuSalesRow, SkuSalesRepository } from './sku-sales.repository';

const AUDITED_FIELDS = [
  'sales_volume',
  'purchase_price',
  'period_from',
  'period_to',
] as const;

export function toSkuSales(row: SkuSalesRow): SkuSales {
  return {
    sku_id: row.skuId,
    sku_code: row.skuCode,
    sku_name: row.skuName,
    sets: sortSkuSets(row.sets),
    sales_volume: row.salesQty,
    purchase_price: row.purchasePrice,
    period_from: row.periodFrom,
    period_to: row.periodTo,
    updated_at: row.updatedAt?.toISOString() ?? null,
  };
}

const stateOf = (row: SkuSalesRow) => ({
  sales_volume: row.salesQty,
  purchase_price: row.purchasePrice,
  period_from: row.periodFrom,
  period_to: row.periodTo,
});

/** Продажи и закуп SKU по сети (Q-61): список, карточка, ручная правка и удаление. */
@Injectable()
export class SkuSalesService {
  constructor(
    private readonly repository: SkuSalesRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(query: ListSkuSalesQuery): Promise<Paginated<SkuSales>> {
    const { rows, total } = await this.repository.list({
      hasSales: query.has_sales,
      set: query.set,
      search: query.q,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toSkuSales),
      meta: toPaginationMeta(query, total),
    };
  }

  async get(skuId: string): Promise<SkuSales> {
    const row = await this.repository.find(skuId);
    if (row === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    return toSkuSales(row);
  }

  async save(
    skuId: string,
    request: SaveSkuSalesRequest,
    actor: ActorContext,
  ): Promise<SkuSales> {
    await this.repository.transaction(async (tx) => {
      const row = await this.repository.find(skuId, tx);
      if (row === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
      if (row.archivedAt !== null) {
        throw new DomainException(ErrorCode.CATALOG_ITEM_ARCHIVED);
      }
      const next = {
        sales_volume: request.sales_volume,
        purchase_price:
          request.purchase_price === undefined
            ? row.purchasePrice
            : request.purchase_price,
        period_from: request.period_from,
        period_to: request.period_to,
      };
      const diff = diffFields(stateOf(row), next, AUDITED_FIELDS);
      if (Object.keys(diff).length === 0) return;
      await this.repository.upsert(
        tx,
        [
          {
            skuId,
            salesQty: next.sales_volume,
            purchasePrice: next.purchase_price,
            periodFrom: next.period_from,
            periodTo: next.period_to,
          },
        ],
        { actorId: actor.actorId, now: this.clock.now() },
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.SkuSales,
          entityId: skuId,
          action:
            row.salesQty === null ? AuditAction.Create : AuditAction.Update,
          diff: { sku_code: row.skuCode, ...diff },
        },
        tx,
      );
    });
    return this.get(skuId);
  }

  async remove(skuId: string, actor: ActorContext): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const removed = await this.repository.delete(skuId, tx);
      if (removed === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.SkuSales,
          entityId: skuId,
          action: AuditAction.Delete,
          diff: {
            sales_volume: { old: removed.salesQty, new: null },
            purchase_price: { old: removed.purchasePrice, new: null },
            period_from: { old: removed.periodFrom, new: null },
            period_to: { old: removed.periodTo, new: null },
          },
        },
        tx,
      );
    });
  }
}
