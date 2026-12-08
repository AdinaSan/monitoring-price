import { Injectable } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import type { DbExecutor } from '../../../database/database.types';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { BasketsService } from '../baskets.service';
import type { BasketRegionStore } from './region-store.dto';
import { RegionStoresRepository } from './region-stores.repository';

/**
 * Опорный магазин Korzinka корзины в регионе (BE-2.17; ответ 2.1, Q-42). Наш магазин —
 * действующий и в этом регионе (иначе 422 `STORE_PAIR_REGION_MISMATCH`). Изменения — в аудит корзины.
 */
@Injectable()
export class RegionStoresService {
  constructor(
    private readonly repository: RegionStoresRepository,
    private readonly baskets: BasketsService,
    private readonly audit: AuditService,
  ) {}

  async list(basketId: string): Promise<BasketRegionStore[]> {
    await this.baskets.get(basketId);
    return (await this.repository.list(basketId)).map((row) => ({
      region_id: row.regionId,
      region_name_ru: row.regionNameRu,
      region_name_uz: row.regionNameUz,
      region_name_en: row.regionNameEn,
      our_store: {
        id: row.ourStoreId,
        code: row.ourStoreCode,
        name: row.ourStoreName,
      },
    }));
  }

  async set(
    basketId: string,
    regionId: string,
    ourStoreId: string,
    actor: ActorContext,
  ): Promise<BasketRegionStore[]> {
    await this.baskets.get(basketId);
    if (!(await this.repository.regionExists(regionId))) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const ourStore = await this.repository.ourStore(ourStoreId);
    if (ourStore === undefined || ourStore.archivedAt !== null) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (ourStore.regionId !== regionId) {
      throw new DomainException(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
        our_store_id: ourStoreId,
        store_region_id: regionId,
        our_store_region_id: ourStore.regionId,
      });
    }
    await this.repository.transaction(async (tx) => {
      const before = await this.repository.find(basketId, regionId, tx);
      if (before?.ourStoreId === ourStoreId) return;
      await this.repository.set(tx, {
        basketId,
        regionId,
        ourStoreId,
        actorId: actor.actorId,
      });
      await this.record(
        tx,
        basketId,
        regionId,
        before?.ourStoreId ?? null,
        ourStoreId,
        actor,
      );
    });
    return this.list(basketId);
  }

  async remove(
    basketId: string,
    regionId: string,
    actor: ActorContext,
  ): Promise<BasketRegionStore[]> {
    await this.baskets.get(basketId);
    await this.repository.transaction(async (tx) => {
      const before = await this.repository.find(basketId, regionId, tx);
      if (before === undefined) return;
      await this.repository.remove(tx, basketId, regionId);
      await this.record(tx, basketId, regionId, before.ourStoreId, null, actor);
    });
    return this.list(basketId);
  }

  private record(
    tx: DbExecutor,
    basketId: string,
    regionId: string,
    previous: string | null,
    next: string | null,
    actor: ActorContext,
  ): Promise<void> {
    return this.audit.record(
      {
        actor,
        entity: AuditEntity.Baskets,
        entityId: basketId,
        action: AuditAction.Update,
        diff: {
          region_store: { region_id: regionId, old: previous, new: next },
        },
      },
      tx,
    );
  }
}
