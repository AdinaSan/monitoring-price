import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import type { AdminPrincipal } from '../../access/admin-principal';
import { diffFields } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { assertCanSeeArchived, canSeeArchived } from '../shared/archive-access';
import {
  LocationEntity,
  mapUniqueViolation,
  notFound,
  type UniqueRule,
} from '../shared/location-errors';
import { isoOrNull } from '../shared/location-schemas';
import type {
  Chain,
  CreateChainRequest,
  ListChainsQuery,
  UpdateChainRequest,
} from './dto/chain.dto';
import { type ChainRow, ChainsRepository } from './chains.repository';

const AUDITED_FIELDS = ['name', 'kind'] as const;
const NAME_TAKEN: UniqueRule = {
  constraint: 'chains_name_active_uq',
  code: ErrorCode.LOCATION_NAME_TAKEN,
  details: { entity: LocationEntity.Chain, field: 'name' },
};

export function toChain(row: ChainRow): Chain {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    archived_at: isoOrNull(row.archivedAt),
    stores_count: row.storesCount,
  };
}

const auditState = (chain: Chain) => ({ name: chain.name, kind: chain.kind });

/**
 * Сети конкурентов и базары (BE-2.01). Не привязаны к региону: читает любая офисная роль,
 * меняет суперадмин. Архивация сети архивирует и её действующие маркеты (конкурент убран
 * из мониторинга целиком); история цен и PI сохраняется, строки не удаляются.
 */
@Injectable()
export class ChainsService {
  constructor(
    private readonly repository: ChainsRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    query: ListChainsQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<Chain>> {
    // Поиск по `ids` — подстановка названий (индексы, отчёты): архивная сеть в истории видна всем.
    if (query.ids === undefined) assertCanSeeArchived(query.status, admin);
    const { rows, total } = await this.repository.list({
      kind: query.kind,
      search: query.q,
      ids: query.ids,
      status: query.status,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return { items: rows.map(toChain), meta: toPaginationMeta(query, total) };
  }

  async get(id: string, admin: AdminPrincipal): Promise<Chain> {
    const row = await this.repository.find(id);
    if (!row || (row.archivedAt !== null && !canSeeArchived(admin))) {
      throw notFound();
    }
    return toChain(row);
  }

  async create(
    request: CreateChainRequest,
    actor: ActorContext,
  ): Promise<Chain> {
    const id = await this.write(async (tx) => {
      const created = await this.repository.insert(
        { ...request, updatedBy: actor.actorId },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Chains,
          entityId: created,
          action: AuditAction.Create,
          diff: { ...request },
        },
        tx,
      );
      return created;
    });
    return this.require(id);
  }

  async update(
    id: string,
    request: UpdateChainRequest,
    actor: ActorContext,
  ): Promise<Chain> {
    const before = await this.require(id);
    await this.write(async (tx) => {
      await this.repository.update(
        id,
        { ...request, updatedBy: actor.actorId },
        tx,
      );
      const diff = diffFields(
        auditState(before),
        auditState({ ...before, ...request }),
        AUDITED_FIELDS,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Chains,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.require(id);
  }

  async archive(id: string, actor: ActorContext): Promise<Chain> {
    const chain = await this.require(id);
    if (chain.archived_at !== null) {
      return chain;
    }
    const at = this.clock.now();
    await this.write(async (tx) => {
      await this.repository.setArchived(id, at, actor.actorId, tx);
      const storeIds = await this.repository.archiveStores(
        id,
        at,
        actor.actorId,
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Chains,
          entityId: id,
          action: AuditAction.Archive,
          diff: { archived_stores: storeIds.length },
        },
        tx,
      );
      for (const storeId of storeIds) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Stores,
            entityId: storeId,
            action: AuditAction.Archive,
            diff: { reason: 'chain_archived', chain_id: id },
          },
          tx,
        );
      }
    });
    return this.require(id);
  }

  /** Возвращает сеть; её маркеты остаются в архиве — их возвращают по одному. */
  async restore(id: string, actor: ActorContext): Promise<Chain> {
    const chain = await this.require(id);
    if (chain.archived_at === null) {
      return chain;
    }
    await this.write(async (tx) => {
      await this.repository.setArchived(id, null, actor.actorId, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Chains,
          entityId: id,
          action: AuditAction.Restore,
        },
        tx,
      );
    });
    return this.require(id);
  }

  private async require(id: string): Promise<Chain> {
    const row = await this.repository.find(id);
    if (!row) {
      throw notFound();
    }
    return toChain(row);
  }

  private async write<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    try {
      return await this.repository.transaction(work);
    } catch (error: unknown) {
      throw mapUniqueViolation(error, [NAME_TAKEN]);
    }
  }
}
