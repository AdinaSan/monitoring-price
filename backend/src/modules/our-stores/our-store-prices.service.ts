import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { AdminPrincipal } from '../access/admin-principal';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../locations/shared/location-errors';
import type {
  ListOurStorePricesQuery,
  OurStorePrice,
  OurStorePriceGap,
  OurStorePriceList,
  UpsertOurStorePricesRequest,
} from './dto/our-store-price.dto';
import { PriceVersionFilter } from './dto/our-store-price.dto';
import {
  OurStorePriceGapsRepository,
  type OurStorePriceGapRow,
} from './our-store-price-gaps.repository';
import {
  OurStorePricesRepository,
  type OurStorePriceRow,
} from './our-store-prices.repository';
import { OurStoresService } from './our-stores.service';

const AUDITED_FIELDS = ['price', 'regular_price'] as const;

export function toOurStorePrice(row: OurStorePriceRow): OurStorePrice {
  return {
    basket_item_id: row.basketItemId,
    sku_id: row.skuId,
    sku_code: row.skuCode,
    sku_name: row.skuName,
    basket_id: row.basketId,
    basket_code: row.basketCode,
    basket_name: row.basketName,
    version_id: row.versionId,
    version: row.version,
    version_status: row.versionStatus,
    price: row.price,
    regular_price: row.regularPrice,
    is_promo: row.regularPrice !== null && row.regularPrice > row.price,
    our_promo_until: row.ourPromoUntil,
    updated_at: row.updatedAt.toISOString(),
  };
}

export function toOurStorePriceGap(row: OurStorePriceGapRow): OurStorePriceGap {
  return {
    basket_item_id: row.basketItemId,
    sku_id: row.skuId,
    sku_code: row.skuCode,
    sku_name: row.skuName,
    basket_id: row.basketId,
    basket_code: row.basketCode,
    basket_name: row.basketName,
    version_id: row.versionId,
    version: row.version,
    version_status: row.versionStatus,
    our_promo_until: row.ourPromoUntil,
  };
}

/**
 * Цены наших магазинов по позициям корзин (BE-2.13). Цена хранится на строку корзины
 * (SKU в версии): у K097, K083, K102 свои цены. Чтение — по региону магазина,
 * изменение — суперадмин. Корзины и их версии отсюда не меняются.
 */
@Injectable()
export class OurStorePricesService {
  constructor(
    private readonly repository: OurStorePricesRepository,
    private readonly gaps: OurStorePriceGapsRepository,
    private readonly ourStores: OurStoresService,
    private readonly audit: AuditService,
  ) {}

  async list(
    ourStoreId: string,
    query: ListOurStorePricesQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<OurStorePrice>> {
    await this.ourStores.getRow(ourStoreId, admin);
    const { rows, total } = await this.repository.list({
      ourStoreId,
      basketId: query.basket_id,
      activeOnly: query.version === PriceVersionFilter.Active,
      search: query.q,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toOurStorePrice),
      meta: toPaginationMeta(query, total),
    };
  }

  /** Позиции корзин, для которых у магазина ещё нет цены: их можно создать через `upsert`. */
  async listGaps(
    ourStoreId: string,
    query: ListOurStorePricesQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<OurStorePriceGap>> {
    await this.ourStores.getRow(ourStoreId, admin);
    const { rows, total } = await this.gaps.list({
      ourStoreId,
      basketId: query.basket_id,
      activeOnly: query.version === PriceVersionFilter.Active,
      search: query.q,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toOurStorePriceGap),
      meta: toPaginationMeta(query, total),
    };
  }

  /** Сохраняет цены одной транзакцией; неизменённые строки пропускаются и в аудит не попадают. */
  async upsert(
    ourStoreId: string,
    request: UpsertOurStorePricesRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<OurStorePriceList> {
    const store = await this.ourStores.getRow(ourStoreId, admin);
    if (store.archivedAt !== null) {
      throw archivedError(LocationEntity.OurStore, ourStoreId);
    }
    const itemIds = request.items.map((item) => item.basket_item_id);
    const existing = await this.repository.existingItemIds(itemIds);
    const missing = itemIds.filter((id) => !existing.has(id));
    if (missing.length > 0) {
      throw new DomainException(ErrorCode.NOT_FOUND, {
        basket_item_ids: missing,
      });
    }
    await this.repository.transaction(async (tx) => {
      const before = new Map(
        (await this.repository.stored(ourStoreId, itemIds, tx)).map((row) => [
          row.basketItemId,
          row,
        ]),
      );
      for (const item of request.items) {
        const next = {
          price: item.price,
          regularPrice: item.regular_price ?? null,
        };
        const previous = before.get(item.basket_item_id);
        if (
          previous?.price === next.price &&
          previous.regularPrice === next.regularPrice
        ) {
          continue;
        }
        const id = await this.repository.upsert(
          ourStoreId,
          item.basket_item_id,
          next,
          actor.actorId,
          tx,
        );
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.OurStorePrices,
            entityId: id,
            action:
              previous === undefined ? AuditAction.Create : AuditAction.Update,
            diff: {
              our_store_id: ourStoreId,
              basket_item_id: item.basket_item_id,
              ...diffFields(
                {
                  price: previous?.price ?? null,
                  regular_price: previous?.regularPrice ?? null,
                },
                { price: next.price, regular_price: next.regularPrice },
                AUDITED_FIELDS,
              ),
            },
          },
          tx,
        );
      }
    });
    const saved = new Map(
      (await this.repository.findByItems(ourStoreId, itemIds)).map((row) => [
        row.basketItemId,
        row,
      ]),
    );
    return {
      items: itemIds.flatMap((id) => {
        const row = saved.get(id);
        return row === undefined ? [] : [toOurStorePrice(row)];
      }),
    };
  }

  async remove(
    ourStoreId: string,
    basketItemId: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<void> {
    await this.ourStores.getRow(ourStoreId, admin);
    await this.repository.transaction(async (tx) => {
      const removed = await this.repository.delete(
        ourStoreId,
        basketItemId,
        tx,
      );
      if (!removed) {
        throw notFound();
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.OurStorePrices,
          entityId: removed.id,
          action: AuditAction.Delete,
          diff: {
            our_store_id: ourStoreId,
            basket_item_id: basketItemId,
            price: { old: removed.price, new: null },
            regular_price: { old: removed.regularPrice, new: null },
          },
        },
        tx,
      );
    });
  }
}
