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
import type { AdminPrincipal } from '../access/admin-principal';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../locations/shared/location-errors';
import { OurStoresService } from '../our-stores/our-stores.service';
import { sortSkuSets } from '../skus/sku-sets';
import { SkusService } from '../skus/skus.service';
import type {
  ListSkuStorePricesQuery,
  SaveSkuStorePriceRequest,
  SkuStorePrice,
} from './dto/sku-store-price.dto';
import {
  type SkuStorePriceRow,
  SkuStorePricesRepository,
} from './sku-store-prices.repository';

const AUDITED_FIELDS = ['price', 'regular_price', 'promo_until'] as const;

export function toSkuStorePrice(row: SkuStorePriceRow): SkuStorePrice {
  return {
    sku_id: row.skuId,
    sku_code: row.skuCode,
    sku_name: row.skuName,
    sets: sortSkuSets(row.sets),
    price: row.price,
    regular_price: row.regularPrice,
    is_promo:
      row.price !== null &&
      row.regularPrice !== null &&
      row.regularPrice > row.price,
    promo_until: row.promoUntil,
    updated_at: row.updatedAt?.toISOString() ?? null,
  };
}

const auditState = (row: SkuStorePrice) => ({
  price: row.price,
  regular_price: row.regular_price,
  promo_until: row.promo_until,
});

/** Цены SKU в наших магазинах (Q-61): список, «без цены», ручная правка и удаление. */
@Injectable()
export class SkuStorePricesService {
  constructor(
    private readonly repository: SkuStorePricesRepository,
    private readonly ourStores: OurStoresService,
    private readonly skus: SkusService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    ourStoreId: string,
    query: ListSkuStorePricesQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<SkuStorePrice>> {
    await this.ourStores.getRow(ourStoreId, admin);
    const { rows, total } = await this.repository.list({
      ourStoreId,
      hasPrice: query.has_price,
      set: query.set,
      search: query.q,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toSkuStorePrice),
      meta: toPaginationMeta(query, total),
    };
  }

  async save(
    ourStoreId: string,
    skuId: string,
    request: SaveSkuStorePriceRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<SkuStorePrice> {
    const store = await this.ourStores.getRow(ourStoreId, admin);
    if (store.archivedAt !== null) {
      throw archivedError(LocationEntity.OurStore, ourStoreId);
    }
    if ((await this.skus.get(skuId)).archived_at !== null) {
      throw new DomainException(ErrorCode.CATALOG_ITEM_ARCHIVED);
    }
    await this.repository.transaction(async (tx) => {
      const row = await this.repository.find(ourStoreId, skuId, tx);
      if (row === undefined) throw notFound();
      const diff = diffFields(
        auditState(toSkuStorePrice(row)),
        request,
        AUDITED_FIELDS,
      );
      if (Object.keys(diff).length === 0) return;
      await this.repository.upsert(
        tx,
        [
          {
            ourStoreId,
            skuId,
            price: request.price,
            regularPrice: request.regular_price,
            promoUntil: request.promo_until,
          },
        ],
        { actorId: actor.actorId, now: this.clock.now() },
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.SkuStorePrices,
          entityId: skuId,
          action: row.price === null ? AuditAction.Create : AuditAction.Update,
          diff: { our_store_id: ourStoreId, sku_code: row.skuCode, ...diff },
        },
        tx,
      );
    });
    return this.require(ourStoreId, skuId);
  }

  async remove(
    ourStoreId: string,
    skuId: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<void> {
    await this.ourStores.getRow(ourStoreId, admin);
    await this.repository.transaction(async (tx) => {
      const removed = await this.repository.delete(ourStoreId, skuId, tx);
      if (removed === undefined) throw notFound();
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.SkuStorePrices,
          entityId: skuId,
          action: AuditAction.Delete,
          diff: {
            our_store_id: ourStoreId,
            price: { old: removed.price, new: null },
            regular_price: { old: removed.regularPrice, new: null },
            promo_until: { old: removed.promoUntil, new: null },
          },
        },
        tx,
      );
    });
  }

  private async require(
    ourStoreId: string,
    skuId: string,
  ): Promise<SkuStorePrice> {
    const row = await this.repository.find(ourStoreId, skuId);
    if (row === undefined) throw notFound();
    return toSkuStorePrice(row);
  }
}
