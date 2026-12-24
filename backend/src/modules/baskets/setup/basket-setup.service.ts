import { Injectable } from '@nestjs/common';
import {
  BasketComposition,
  BasketFrequency,
  BasketKind,
} from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  fieldError,
  validationFailed,
} from '../../../common/errors/field-errors';
import type { ActorContext } from '../../../common/http/actor-context';
import { uniqueViolationConstraint } from '../../../database/pg-errors';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import {
  CompositionActionsService,
  toCompositionSource,
} from '../../basket-composition/composition-actions.service';
import { CompositionService } from '../../basket-composition/composition.service';
import { BasketLinksRepository } from '../basket-links.repository';
import { BasketOperatorsService } from '../basket-operators/basket-operators.service';
import { BasketScheduleService } from '../basket-schedule.service';
import { BASKET_CODE_UNIQUE } from '../baskets.constants';
import { BasketsRepository } from '../baskets.repository';
import { BasketsService } from '../baskets.service';
import type { Basket } from '../dto/basket.dto';
import { RegionStoresRepository } from '../region-stores/region-stores.repository';
import { basketCodeBase, freeBasketCode } from './basket-code';
import {
  BasketSetupFieldError,
  type SetupBasketRequest,
} from './basket-setup.dto';

/**
 * Создание корзины из мастера «Что, где, кто, когда» (Q-61) — одна транзакция: корзина с кодом
 * из названия, состав, конкуренты и маркеты, опорные магазины, операторы, сроки сборов.
 */
@Injectable()
export class BasketSetupService {
  constructor(
    private readonly repository: BasketsRepository,
    private readonly baskets: BasketsService,
    private readonly links: BasketLinksRepository,
    private readonly regionStores: RegionStoresRepository,
    private readonly operators: BasketOperatorsService,
    private readonly schedules: BasketScheduleService,
    private readonly composition: CompositionService,
    private readonly compositionActions: CompositionActionsService,
    private readonly audit: AuditService,
  ) {}

  async setup(
    request: SetupBasketRequest,
    actor: ActorContext,
  ): Promise<Basket> {
    const source = toCompositionSource(request.composition);
    await this.check(request);
    await this.compositionActions.assertSkus(source);
    const schedule =
      request.schedule === undefined
        ? null
        : await this.schedules.resolve(request.schedule);
    // До транзакции: запросы мимо неё внутри транзакции недопустимы.
    const storeChainIds = await this.links.chainIdsOfStores(request.store_ids);
    try {
      const id = await this.repository.transaction(async (tx) => {
        const base = basketCodeBase(request.name);
        const code = freeBasketCode(
          base,
          new Set(await this.repository.codesStartingWith(tx, base)),
        );
        const basket = await this.repository.insert(tx, {
          code,
          name: request.name,
          description: request.description ?? null,
          ownerId: request.owner_id ?? null,
          kind: request.kind,
          updatedBy: actor.actorId,
        });
        const chainIds = new Set(request.places.map((place) => place.chain_id));
        let stores = 0;
        for (const place of request.places) {
          for (const regionId of place.region_ids) {
            stores += await this.links.bindStores(
              tx,
              basket.id,
              { chainId: place.chain_id, regionId },
              actor.actorId,
            );
          }
        }
        if (request.store_ids.length > 0) {
          stores += await this.links.bindStores(
            tx,
            basket.id,
            { storeIds: request.store_ids },
            actor.actorId,
          );
          for (const chainId of storeChainIds) chainIds.add(chainId);
        }
        for (const chainId of chainIds) {
          await this.links.addCompetitor(tx, basket.id, chainId, actor.actorId);
        }
        for (const entry of request.region_stores) {
          await this.regionStores.set(tx, {
            basketId: basket.id,
            regionId: entry.region_id,
            ourStoreId: entry.our_store_id,
            actorId: actor.actorId,
          });
        }
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Baskets,
            entityId: basket.id,
            action: AuditAction.Create,
            diff: {
              code: basket.code,
              name: basket.name,
              description: basket.description,
              owner_id: basket.ownerId,
              kind: basket.kind,
              competitors: [...chainIds],
              stores,
              region_stores: request.region_stores,
              operator_ids: request.operator_ids,
            },
          },
          tx,
        );
        await this.operators.link(tx, basket.id, request.operator_ids, actor);
        if (source.composition !== BasketComposition.File) {
          await this.composition.setSource(tx, basket.id, source, actor);
        }
        if (schedule !== null) {
          await this.schedules.save(tx, basket.id, schedule, actor);
        }
        return basket.id;
      });
      return await this.baskets.get(id);
    } catch (error: unknown) {
      // Два мастера с одним названием одновременно: код заняли между проверкой и вставкой.
      if (uniqueViolationConstraint(error) === BASKET_CODE_UNIQUE) {
        throw new DomainException(
          ErrorCode.BASKET_CODE_TAKEN,
          { field: 'name' },
          { cause: error },
        );
      }
      throw error;
    }
  }

  /** Проверки до транзакции: ссылки существуют, разовая корзина без повтора. */
  private async check(request: SetupBasketRequest): Promise<void> {
    if (
      request.kind === BasketKind.Once &&
      request.schedule !== undefined &&
      request.schedule.frequency !== BasketFrequency.Once
    ) {
      throw validationFailed([
        fieldError('schedule.frequency', BasketSetupFieldError.OnceRequired),
      ]);
    }
    await this.baskets.assertOwner(request.owner_id);
    await this.operators.assertAssignable(request.operator_ids);
    for (const place of request.places) {
      if (!(await this.links.isActiveChain(place.chain_id))) {
        throw new DomainException(ErrorCode.NOT_FOUND, {
          field: 'places',
          chain_id: place.chain_id,
        });
      }
    }
    const regionIds = new Set([
      ...request.places.flatMap((place) => place.region_ids),
      ...request.region_stores.map((entry) => entry.region_id),
    ]);
    for (const regionId of regionIds) {
      if (!(await this.regionStores.regionExists(regionId))) {
        throw new DomainException(ErrorCode.NOT_FOUND, {
          field: 'region_id',
          region_id: regionId,
        });
      }
    }
    if (request.store_ids.length > 0) {
      const existing = new Set(
        await this.links.existingStoreIds(request.store_ids),
      );
      const missing = request.store_ids.filter((id) => !existing.has(id));
      if (missing.length > 0) {
        throw new DomainException(ErrorCode.NOT_FOUND, {
          field: 'store_ids',
          store_ids: missing,
        });
      }
    }
    for (const entry of request.region_stores) {
      const ourStore = await this.regionStores.ourStore(entry.our_store_id);
      if (ourStore === undefined || ourStore.archivedAt !== null) {
        throw new DomainException(ErrorCode.NOT_FOUND, {
          field: 'region_stores',
          our_store_id: entry.our_store_id,
        });
      }
      if (ourStore.regionId !== entry.region_id) {
        throw new DomainException(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
          our_store_id: entry.our_store_id,
          store_region_id: entry.region_id,
          our_store_region_id: ourStore.regionId,
        });
      }
    }
  }
}
