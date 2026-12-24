import { Injectable } from '@nestjs/common';
import { ImportRowAction } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import type { RegionScope } from '../access/region-scope';
import { ChainCreator } from '../locations/chains/chain-creator';
import { StoreCreator } from '../locations/stores/store-creator';
import type { LockedChain } from '../locations/stores/store-roles.repository';
import { StoreRoleKeeper } from '../locations/stores/store-role.keeper';
import type { CompetitorImportResult } from './competitors-import.kind';
import { CompetitorsImportRepository } from './competitors-import.repository';
import {
  type PlanInputRow,
  type PlannedStore,
  planCompetitorRows,
  summarizePlan,
} from './domain/competitor-plan';

/**
 * Запись проверенного файла в транзакции применения. Справочники сверяются заново: появились
 * ошибки (город архивировали, конкурент сменил вид…) — 409 `IMPORT_OUTDATED`, ничего не записано.
 */
@Injectable()
export class CompetitorsImportApplier {
  constructor(
    private readonly repository: CompetitorsImportRepository,
    private readonly chains: ChainCreator,
    private readonly stores: StoreCreator,
    private readonly roles: StoreRoleKeeper,
  ) {}

  async apply(
    importId: string,
    rows: readonly PlanInputRow[],
    scope: RegionScope,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<CompetitorImportResult> {
    const directory = await this.repository.directory(scope, tx);
    const planned = planCompetitorRows(rows, directory);
    const invalid = planned.filter(
      (row) => row.action === ImportRowAction.Invalid,
    ).length;
    if (invalid > 0) {
      throw outdated({ rows_with_errors: invalid });
    }
    const context = { import_id: importId };
    const locked = new Map<string, LockedChain>();
    for (const store of inLockOrder(
      planned.flatMap((row) => row.store ?? []),
    )) {
      let chain = locked.get(store.competitorKey);
      if (chain === undefined) {
        const id =
          store.chainId ??
          (await this.chains.create(
            { name: store.competitor, kind: store.kind },
            actor,
            tx,
            context,
          ));
        chain = await this.roles.lock(id, tx);
        if (chain === undefined || chain.archivedAt !== null) {
          throw outdated({ rows_with_errors: 1 });
        }
        locked.set(store.competitorKey, chain);
      }
      await this.stores.create(
        chain,
        {
          cityId: store.city.id,
          regionId: store.city.regionId,
          name: store.name,
          address: store.address,
          ourStoreId: store.ourStoreId,
        },
        actor,
        tx,
        context,
      );
    }
    const plan = summarizePlan(planned);
    return {
      competitors_created: plan.new_competitors.length,
      stores_created: plan.new_stores,
      unchanged: plan.unchanged_stores,
    };
  }
}

/**
 * Конкуренты блокируются всегда в одном порядке (две загрузки не заблокируют друг друга);
 * порядок маркетов одного конкурента — как в файле: первый в регионе станет основным.
 */
function inLockOrder(stores: readonly PlannedStore[]): PlannedStore[] {
  return stores.toSorted((a, b) =>
    a.competitorKey < b.competitorKey
      ? -1
      : Number(a.competitorKey > b.competitorKey),
  );
}

export const outdated = (details: Record<string, number>): DomainException =>
  new DomainException(ErrorCode.IMPORT_OUTDATED, details);
