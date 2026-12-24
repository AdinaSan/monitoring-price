import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { BasketOperatorsDistributor } from '../tasks/basket-operators/basket-operators.distributor';
import type {
  BasketCompetitor,
  BasketStore,
  BasketStoreSelection,
  BasketStoresChange,
  ListBasketStoresQuery,
} from './dto/basket-links.dto';
import {
  BasketLinksRepository,
  type StoreFilter,
} from './basket-links.repository';
import { BasketsRepository } from './baskets.repository';
import { collectorsOf, type OperatorName } from './store-collectors';

function filterOf(selection: BasketStoreSelection): StoreFilter {
  return {
    storeIds: selection.store_ids,
    chainId: selection.chain_id,
    regionId: selection.region_id,
  };
}

/**
 * Конкуренты корзины и привязка к маркетам (BE-2.06). Действуют со следующей волны:
 * генератор фиксирует конкурентов в `wave_competitors` и создаёт задания по привязкам
 * на момент старта; текущая волна не меняется (ТЗ §7, правило 5).
 */
@Injectable()
export class BasketLinksService {
  constructor(
    private readonly links: BasketLinksRepository,
    private readonly baskets: BasketsRepository,
    private readonly distributor: BasketOperatorsDistributor,
    private readonly audit: AuditService,
  ) {}

  async competitors(basketId: string): Promise<BasketCompetitor[]> {
    await this.requireBasket(basketId);
    const rows = await this.links.competitors(basketId);
    return rows.map((row) => ({
      chain_id: row.chain.id,
      name: row.chain.name,
      kind: row.chain.kind,
      archived: row.chain.archivedAt !== null,
      stores_bound: row.storesBound,
      added_at: row.addedAt.toISOString(),
    }));
  }

  async addCompetitor(
    basketId: string,
    chainId: string,
    actor: ActorContext,
  ): Promise<BasketCompetitor[]> {
    if (!(await this.links.isActiveChain(chainId))) {
      throw new DomainException(ErrorCode.NOT_FOUND, { field: 'chain_id' });
    }
    await this.change(basketId, actor, async (tx) =>
      (await this.links.addCompetitor(tx, basketId, chainId, actor.actorId))
        ? { action: AuditAction.Link, diff: { competitor_added: chainId } }
        : null,
    );
    return this.competitors(basketId);
  }

  async removeCompetitor(
    basketId: string,
    chainId: string,
    actor: ActorContext,
  ): Promise<void> {
    await this.change(basketId, actor, async (tx) =>
      (await this.links.removeCompetitor(tx, basketId, chainId))
        ? { action: AuditAction.Unlink, diff: { competitor_removed: chainId } }
        : null,
    );
  }

  async stores(
    basketId: string,
    query: ListBasketStoresQuery,
  ): Promise<Paginated<BasketStore>> {
    await this.requireBasket(basketId);
    const { rows, total } = await this.links.listStores(
      basketId,
      { chainId: query.chain_id, regionId: query.region_id },
      query.page_size,
      toPaginationOffset(query),
    );
    const shared = await this.sharedOperators(basketId);
    return {
      items: rows.map((row) => ({
        store_id: row.store.id,
        name: row.store.name,
        address: row.store.address,
        city_name: row.cityName,
        chain: {
          id: row.chain.id,
          name: row.chain.name,
          kind: row.chain.kind,
          is_competitor: row.isCompetitor,
        },
        region: {
          id: row.region.id,
          name_ru: row.region.nameRu,
          name_uz: row.region.nameUz,
          name_en: row.region.nameEn,
        },
        archived: row.store.archivedAt !== null,
        ...collectorsOf(row.pinned, shared.get(row.region.id) ?? []),
        bound_at: row.boundAt.toISOString(),
      })),
      meta: toPaginationMeta(query, total),
    };
  }

  async bindStores(
    basketId: string,
    selection: BasketStoreSelection,
    actor: ActorContext,
  ): Promise<BasketStoresChange> {
    if (selection.store_ids !== undefined) {
      const existing = new Set(
        await this.links.existingStoreIds(selection.store_ids),
      );
      const missing = selection.store_ids.filter((id) => !existing.has(id));
      if (missing.length > 0) {
        throw new DomainException(ErrorCode.NOT_FOUND, {
          field: 'store_ids',
          store_ids: missing,
        });
      }
    }
    return this.changeStores(
      basketId,
      selection,
      actor,
      AuditAction.Link,
      (tx, filter) =>
        this.links.bindStores(tx, basketId, filter, actor.actorId),
    );
  }

  unbindStores(
    basketId: string,
    selection: BasketStoreSelection,
    actor: ActorContext,
  ): Promise<BasketStoresChange> {
    return this.changeStores(
      basketId,
      selection,
      actor,
      AuditAction.Unlink,
      (tx, filter) => this.links.unbindStores(tx, basketId, filter),
    );
  }

  private async changeStores(
    basketId: string,
    selection: BasketStoreSelection,
    actor: ActorContext,
    action: AuditAction,
    apply: (tx: DbExecutor, filter: StoreFilter) => Promise<number>,
  ): Promise<BasketStoresChange> {
    let affected = 0;
    await this.change(basketId, actor, async (tx) => {
      affected = await apply(tx, filterOf(selection));
      return affected === 0
        ? null
        : { action, diff: { stores: { ...selection, affected } } };
    });
    return { affected, stores_count: await this.links.countStores(basketId) };
  }

  /** Блокирует корзину (не в архиве), выполняет изменение и пишет аудит, если что-то изменилось. */
  private async change(
    basketId: string,
    actor: ActorContext,
    work: (
      tx: DbExecutor,
    ) => Promise<{ action: AuditAction; diff: Record<string, unknown> } | null>,
  ): Promise<void> {
    await this.baskets.transaction(async (tx) => {
      const basket = await this.baskets.lock(tx, basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      const outcome = await work(tx);
      if (outcome !== null) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Baskets,
            entityId: basketId,
            action: outcome.action,
            diff: outcome.diff,
          },
          tx,
        );
      }
    });
  }

  /** Операторы корзины по регионам — кому достанутся маркеты без закреплённого оператора. */
  private async sharedOperators(
    basketId: string,
  ): Promise<Map<string, OperatorName[]>> {
    const rows = await this.distributor.operatorsOf(basketId);
    return Map.groupBy(
      rows.map((row) => ({ ...row, id: row.operatorId })),
      (row) => row.regionId,
    );
  }

  private async requireBasket(basketId: string): Promise<void> {
    if ((await this.baskets.find(basketId)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
  }
}
