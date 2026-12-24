import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { SkuSource } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from '../categories/categories.service';
import type { Sku } from './dto/sku.dto';
import type {
  CreateSkuRequest,
  ListSkusQuery,
  UpdateSkuRequest,
} from './dto/sku-requests.dto';
import { formatManualSkuCode, isPackConsistent } from './sku-rules';
import { SKU_AUDITED_FIELDS, skuAuditState, toSku } from './skus.mapper';
import { SkusRepository } from './skus.repository';

/**
 * Справочник SKU (BE-2.03): список, карточка, ручное создание, изменение, архив и восстановление.
 * Пакетная загрузка — `SkuBulkService`. Каждое изменение пишется в аудит в той же транзакции.
 */
@Injectable()
export class SkusService {
  constructor(
    private readonly repository: SkusRepository,
    private readonly categories: CategoriesService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(query: ListSkusQuery): Promise<Paginated<Sku>> {
    const { rows, total } = await this.repository.list({
      search: query.q,
      categoryId: query.category_id,
      productGroup: query.product_group,
      source: query.source,
      set: query.set,
      hasEan: query.has_ean,
      inBaskets: query.in_baskets,
      ids: query.ids,
      archive: query.archive,
      sort: query.sort,
      order: query.order,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return { items: rows.map(toSku), meta: toPaginationMeta(query, total) };
  }

  async get(id: string): Promise<Sku> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return toSku(row);
  }

  async createManual(
    request: CreateSkuRequest,
    actor: ActorContext,
  ): Promise<Sku> {
    await this.assertCategoryUsable(request.category_id);
    const id = await this.repository.transaction(async (tx) => {
      const code = formatManualSkuCode(
        await this.repository.nextManualNumber(tx),
      );
      const [created] = await this.repository.insert(
        [
          {
            code,
            source: SkuSource.Manual,
            name: request.name,
            categoryId: request.category_id,
            brand: request.brand,
            packQty: request.pack_qty,
            packUnit: request.pack_unit,
            spec: request.spec,
            ean: request.ean,
            kmNumber: request.km_number,
            sets: request.sets,
          },
        ],
        tx,
      );
      if (created === undefined) {
        throw new Error('SKU insert returned no row');
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Skus,
          entityId: created,
          action: AuditAction.Create,
          diff: { code, source: SkuSource.Manual, ...request },
        },
        tx,
      );
      return created;
    });
    return this.get(id);
  }

  async update(
    id: string,
    request: UpdateSkuRequest,
    actor: ActorContext,
  ): Promise<Sku> {
    const before = await this.get(id);
    if (before.archived_at !== null) {
      throw new DomainException(ErrorCode.CATALOG_ITEM_ARCHIVED);
    }
    const beforeState = skuAuditState(before);
    const after = {
      name: request.name ?? before.name,
      category_id:
        request.category_id === undefined
          ? beforeState.category_id
          : request.category_id,
      brand: request.brand === undefined ? before.brand : request.brand,
      pack_qty:
        request.pack_qty === undefined ? before.pack_qty : request.pack_qty,
      pack_unit:
        request.pack_unit === undefined ? before.pack_unit : request.pack_unit,
      spec: request.spec === undefined ? before.spec : request.spec,
      ean: request.ean === undefined ? before.ean : request.ean,
      km_number:
        request.km_number === undefined ? before.km_number : request.km_number,
      sets: request.sets ?? before.sets,
    };
    if (!isPackConsistent(after.pack_qty, after.pack_unit)) {
      throw validationFailed([
        fieldError('pack_unit', 'pack_qty и pack_unit задаются только вместе'),
      ]);
    }
    const diff = diffFields(beforeState, after, SKU_AUDITED_FIELDS);
    if (Object.keys(diff).length === 0) {
      return before;
    }
    if (diff.category_id !== undefined) {
      await this.assertCategoryUsable(after.category_id);
    }
    await this.repository.transaction(async (tx) => {
      await this.repository.update(
        id,
        {
          name: after.name,
          categoryId: after.category_id,
          brand: after.brand,
          packQty: after.pack_qty,
          packUnit: after.pack_unit,
          spec: after.spec,
          ean: after.ean,
          kmNumber: after.km_number,
          sets: after.sets,
        },
        actor.actorId,
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Skus,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Архив: SKU пропадает из выбора, история волн и корзин остаётся. Повтор безопасен. */
  async archive(id: string, actor: ActorContext): Promise<Sku> {
    return this.toggleArchive(id, true, actor);
  }

  async restore(id: string, actor: ActorContext): Promise<Sku> {
    return this.toggleArchive(id, false, actor);
  }

  private async toggleArchive(
    id: string,
    archive: boolean,
    actor: ActorContext,
  ): Promise<Sku> {
    const current = await this.get(id);
    if ((current.archived_at !== null) === archive) {
      return current;
    }
    await this.repository.transaction(async (tx: DbExecutor) => {
      await this.repository.setArchived(
        id,
        archive ? this.clock.now() : null,
        actor.actorId,
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Skus,
          entityId: id,
          action: archive ? AuditAction.Archive : AuditAction.Restore,
          diff: { code: current.code },
        },
        tx,
      );
    });
    return this.get(id);
  }

  private async assertCategoryUsable(categoryId: string | null): Promise<void> {
    if (
      categoryId !== null &&
      !(await this.categories.findActive(categoryId))
    ) {
      throw validationFailed([
        fieldError(
          'category_id',
          'Category does not exist or is archived',
          'category_not_found',
        ),
      ]);
    }
  }
}
