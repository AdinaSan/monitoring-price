import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import { DomainException } from '../../../common/errors/domain.exception';
import type { ActorContext } from '../../../common/http/actor-context';
import type { DbExecutor } from '../../../database/database.types';
import type { AdminPrincipal } from '../../access/admin-principal';
import { ChainCreator } from '../chains/chain-creator';
import { ChainsRepository } from '../chains/chains.repository';
import { CHAIN_NAME_TAKEN, toChain } from '../chains/chains.service';
import { assertCanSeeArchived } from '../shared/archive-access';
import {
  archivedError,
  LocationEntity,
  mapUniqueViolation,
  notFound,
} from '../shared/location-errors';
import { RecordStatus } from '../shared/record-status';
import { type NewStore, StoreCreator } from '../stores/store-creator';
import { StoreReferences } from '../stores/store-references';
import { StoreRoleKeeper } from '../stores/store-role.keeper';
import { toStore } from '../stores/stores.mapper';
import { StoresRepository } from '../stores/stores.repository';
import {
  type CompetitorFilter,
  CompetitorsRepository,
} from './competitors.repository';
import type { Competitor, ListCompetitorsQuery } from './dto/competitor.dto';
import type {
  AddCompetitorStoresRequest,
  CompetitorStoreInput,
  CreateCompetitorRequest,
} from './dto/competitor-write.dto';

/**
 * Экран «Конкуренты» (Q-61): конкуренты с вложенными маркетами и их создание одной транзакцией.
 * Правила те же, что у `POST /chains` и `POST /stores`: общие `ChainCreator` и `StoreCreator`.
 */
@Injectable()
export class CompetitorsService {
  constructor(
    private readonly repository: CompetitorsRepository,
    private readonly chains: ChainsRepository,
    private readonly stores: StoresRepository,
    private readonly chainCreator: ChainCreator,
    private readonly storeCreator: StoreCreator,
    private readonly references: StoreReferences,
    private readonly roles: StoreRoleKeeper,
  ) {}

  async list(
    query: ListCompetitorsQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<Competitor>> {
    assertCanSeeArchived(query.status, admin);
    if (query.region_id !== undefined) {
      admin.regionScope.assertRegion(query.region_id);
    }
    const filter: CompetitorFilter = {
      scope: admin.regionScope,
      regionId: query.region_id,
      kind: query.kind,
      hasPair: query.has_pair,
      search: query.q,
      status: query.status,
    };
    const { ids, total } = await this.repository.page(
      filter,
      query.page_size,
      toPaginationOffset(query),
    );
    return {
      items: await this.assemble(ids, filter),
      meta: toPaginationMeta(query, total),
    };
  }

  async create(
    request: CreateCompetitorRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<Competitor> {
    const stores = await this.resolveStores(request.stores, admin);
    const id = await this.write(async (tx) => {
      const chainId = await this.chainCreator.create(request, actor, tx);
      await this.insertStores(chainId, stores, actor, tx);
      return chainId;
    });
    return this.one(id, admin);
  }

  async addStores(
    id: string,
    request: AddCompetitorStoresRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<Competitor> {
    await this.references.requireActiveChain(id);
    const stores = await this.resolveStores(request.stores, admin);
    await this.write((tx) => this.insertStores(id, stores, actor, tx));
    return this.one(id, admin);
  }

  /** Проверяет ссылки всех маркетов до записи; в ошибке — номер маркета в запросе. */
  private async resolveStores(
    inputs: readonly CompetitorStoreInput[],
    admin: AdminPrincipal,
  ): Promise<NewStore[]> {
    const resolved: NewStore[] = [];
    for (const [index, input] of inputs.entries()) {
      const place = {
        cityId: input.city_id,
        ourStoreId: input.our_store_id ?? null,
      };
      try {
        resolved.push({
          ...place,
          regionId: await this.references.requirePlace(place, admin),
          name: input.name,
          address: input.address ?? null,
        });
      } catch (error: unknown) {
        throw withStoreIndex(error, index);
      }
    }
    return resolved;
  }

  private async insertStores(
    chainId: string,
    stores: readonly NewStore[],
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    const chain = await this.roles.lock(chainId, tx);
    if (!chain) {
      throw notFound();
    }
    if (chain.archivedAt !== null) {
      throw archivedError(LocationEntity.Chain, chainId);
    }
    for (const store of stores) {
      await this.storeCreator.create(chain, store, actor, tx);
    }
  }

  private async one(id: string, admin: AdminPrincipal): Promise<Competitor> {
    const [competitor] = await this.assemble([id], {
      scope: admin.regionScope,
      status: RecordStatus.Active,
    });
    if (competitor === undefined) {
      throw notFound();
    }
    return competitor;
  }

  private async assemble(
    ids: readonly string[],
    filter: CompetitorFilter,
  ): Promise<Competitor[]> {
    if (ids.length === 0) return [];
    const [chains, storeIds, regions] = await Promise.all([
      this.chains.findMany(ids),
      this.repository.storeIds(filter, ids),
      this.repository.primaryRegions(filter.scope, ids),
    ]);
    const rows = await this.stores.findMany(
      [...storeIds.values()].flatMap((entry) => entry.ids),
    );
    return chains.map((chain) => ({
      ...toChain(chain),
      stores_matched: storeIds.get(chain.id)?.matched ?? 0,
      stores: rows.filter((row) => row.chainId === chain.id).map(toStore),
      primary_regions: regions
        .filter((region) => region.chainId === chain.id)
        .map((region) => ({
          region_id: region.regionId,
          region_name_ru: region.nameRu,
          region_name_uz: region.nameUz,
          region_name_en: region.nameEn,
          stores_count: region.storesCount,
        })),
    }));
  }

  private async write<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    try {
      return await this.stores.transaction(work);
    } catch (error: unknown) {
      throw mapUniqueViolation(error, [CHAIN_NAME_TAKEN]);
    }
  }
}

function withStoreIndex(error: unknown, index: number): unknown {
  return error instanceof DomainException
    ? new DomainException(
        error.code,
        { ...error.details, store_index: index },
        { cause: error },
      )
    : error;
}
