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
import {
  type CategoryRow,
  CategoriesRepository,
} from './categories.repository';
import type { Category } from './dto/category.dto';
import type {
  CreateCategoryRequest,
  ListCategoriesQuery,
  UpdateCategoryRequest,
} from './dto/category-requests.dto';

const AUDITED_FIELDS = [
  'sap_code',
  'name_ru',
  'name_uz',
  'name_en',
  'product_group',
] as const;

export function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    sap_code: row.sapCode,
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
    product_group: row.productGroup,
    sku_count: row.skuCount,
    archived_at: row.archivedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

function auditState(category: Category) {
  return {
    sap_code: category.sap_code,
    name_ru: category.name_ru,
    name_uz: category.name_uz,
    name_en: category.name_en,
    product_group: category.product_group,
  };
}

/** Категории справочника (BE-2.02): CRUD, архив вместо удаления, аудит каждого изменения. */
@Injectable()
export class CategoriesService {
  constructor(
    private readonly repository: CategoriesRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(query: ListCategoriesQuery): Promise<Paginated<Category>> {
    const { rows, total } = await this.repository.list({
      search: query.q,
      productGroup: query.product_group,
      ids: query.ids,
      archive: query.archive,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toCategory),
      meta: toPaginationMeta(query, total),
    };
  }

  async get(id: string): Promise<Category> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return toCategory(row);
  }

  /** Действующая категория для привязки SKU; `null` — нет такой или в архиве. */
  async findActive(id: string): Promise<Category | null> {
    const row = await this.repository.findById(id);
    return row && row.archivedAt === null ? toCategory(row) : null;
  }

  async create(
    request: CreateCategoryRequest,
    actor: ActorContext,
  ): Promise<Category> {
    await this.assertSapCodeFree(request.sap_code);
    const id = await this.repository.transaction(async (tx) => {
      const created = await this.repository.insert(
        {
          sapCode: request.sap_code,
          nameRu: request.name_ru,
          nameUz: request.name_uz,
          nameEn: request.name_en,
          productGroup: request.product_group,
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Categories,
          entityId: created,
          action: AuditAction.Create,
          diff: { ...request },
        },
        tx,
      );
      return created;
    });
    return this.get(id);
  }

  async update(
    id: string,
    request: UpdateCategoryRequest,
    actor: ActorContext,
  ): Promise<Category> {
    const before = await this.get(id);
    if (before.archived_at !== null) {
      throw new DomainException(ErrorCode.CATALOG_ITEM_ARCHIVED);
    }
    const after = {
      sap_code:
        request.sap_code === undefined ? before.sap_code : request.sap_code,
      name_ru: request.name_ru ?? before.name_ru,
      name_uz: request.name_uz === undefined ? before.name_uz : request.name_uz,
      name_en: request.name_en === undefined ? before.name_en : request.name_en,
      product_group:
        request.product_group === undefined
          ? before.product_group
          : request.product_group,
    };
    const diff = diffFields(auditState(before), after, AUDITED_FIELDS);
    if (Object.keys(diff).length > 0) {
      if (after.sap_code !== before.sap_code) {
        await this.assertSapCodeFree(after.sap_code, id);
      }
      await this.repository.transaction(async (tx) => {
        await this.repository.update(
          id,
          {
            sapCode: after.sap_code,
            nameRu: after.name_ru,
            nameUz: after.name_uz,
            nameEn: after.name_en,
            productGroup: after.product_group,
            updatedBy: actor.actorId,
          },
          tx,
        );
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Categories,
            entityId: id,
            action: AuditAction.Update,
            diff,
          },
          tx,
        );
      });
    }
    return this.get(id);
  }

  /** Архив: 409 `CATEGORY_HAS_SKUS`, если в категории есть действующие SKU. Повтор безопасен. */
  async archive(id: string, actor: ActorContext): Promise<Category> {
    const current = await this.get(id);
    if (current.archived_at === null) {
      await this.repository.transaction(async (tx) => {
        const skuCount = await this.repository.countActiveSkus(id, tx);
        if (skuCount > 0) {
          throw new DomainException(ErrorCode.CATEGORY_HAS_SKUS, {
            sku_count: skuCount,
          });
        }
        await this.repository.setArchived(
          id,
          this.clock.now(),
          actor.actorId,
          tx,
        );
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Categories,
            entityId: id,
            action: AuditAction.Archive,
          },
          tx,
        );
      });
    }
    return this.get(id);
  }

  async restore(id: string, actor: ActorContext): Promise<Category> {
    const current = await this.get(id);
    if (current.archived_at !== null) {
      await this.repository.transaction(async (tx) => {
        await this.repository.setArchived(id, null, actor.actorId, tx);
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Categories,
            entityId: id,
            action: AuditAction.Restore,
          },
          tx,
        );
      });
    }
    return this.get(id);
  }

  private async assertSapCodeFree(
    sapCode: string | null,
    exceptId?: string,
  ): Promise<void> {
    if (
      sapCode !== null &&
      (await this.repository.isSapCodeTaken(sapCode, exceptId))
    ) {
      throw new DomainException(ErrorCode.CATALOG_CODE_TAKEN, {
        field: 'sap_code',
        value: sapCode,
      });
    }
  }
}
