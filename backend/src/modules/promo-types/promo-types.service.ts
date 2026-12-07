import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type { PromoType } from './dto/promo-type.dto';
import type {
  CreatePromoTypeRequest,
  UpdatePromoTypeRequest,
} from './dto/promo-type-requests.dto';
import {
  GENERATED_PROMO_CODE_LENGTH,
  GENERATED_PROMO_CODE_PREFIX,
} from './promo-types.constants';
import {
  AUDITED_FIELDS,
  assertRules,
  state,
  toPromoType,
  toValues,
} from './promo-types.mapper';
import { PromoTypesRepository } from './promo-types.repository';

/** Типы промо (BE-2.11): CRUD, порядок, архив вместо удаления использованных типов. */
@Injectable()
export class PromoTypesService {
  constructor(
    private readonly repository: PromoTypesRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(archive: ArchiveFilter): Promise<PromoType[]> {
    return (await this.repository.list(archive)).map(toPromoType);
  }

  async get(id: string): Promise<PromoType> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return toPromoType(row);
  }

  async create(
    request: CreatePromoTypeRequest,
    actor: ActorContext,
  ): Promise<PromoType> {
    const values = {
      name_ru: request.name_ru,
      name_uz: request.name_uz,
      name_en: request.name_en,
      index_rule: request.index_rule,
      paid_qty: request.paid_qty,
      free_qty: request.free_qty,
      input_fields: request.input_fields,
      is_visible: request.is_visible,
    };
    assertRules(values);
    const code =
      request.code ??
      `${GENERATED_PROMO_CODE_PREFIX}${randomUUID().replaceAll('-', '').slice(0, GENERATED_PROMO_CODE_LENGTH)}`;
    if (await this.repository.isCodeTaken(code)) {
      throw new DomainException(ErrorCode.CATALOG_CODE_TAKEN, {
        field: 'code',
        value: code,
      });
    }
    const id = await this.repository.transaction(async (tx) => {
      const created = await this.repository.insert(
        {
          ...toValues(values),
          code,
          sortOrder: (await this.repository.maxSortOrder(tx)) + 1,
        },
        actor.actorId,
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.PromoTypes,
          entityId: created,
          action: AuditAction.Create,
          diff: { code, ...values },
        },
        tx,
      );
      return created;
    });
    return this.get(id);
  }

  async update(
    id: string,
    request: UpdatePromoTypeRequest,
    actor: ActorContext,
  ): Promise<PromoType> {
    const before = await this.get(id);
    if (before.archived_at !== null) {
      throw new DomainException(ErrorCode.CATALOG_ITEM_ARCHIVED);
    }
    const beforeState = state(before);
    const after = {
      name_ru: request.name_ru ?? before.name_ru,
      name_uz: request.name_uz ?? before.name_uz,
      name_en: request.name_en ?? before.name_en,
      index_rule: request.index_rule ?? before.index_rule,
      paid_qty:
        request.paid_qty === undefined ? before.paid_qty : request.paid_qty,
      free_qty:
        request.free_qty === undefined ? before.free_qty : request.free_qty,
      input_fields: request.input_fields ?? before.input_fields,
      is_visible: request.is_visible ?? before.is_visible,
    };
    assertRules(after);
    const diff = diffFields(beforeState, after, AUDITED_FIELDS);
    if (Object.keys(diff).length === 0) {
      return before;
    }
    await this.repository.transaction(async (tx) => {
      await this.repository.update(id, toValues(after), actor.actorId, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.PromoTypes,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Новый порядок действующих типов. Состав списка должен совпадать с действующими типами
   * (иначе 409 `CONFLICT`: список изменился, обновите страницу).
   */
  async reorder(
    ids: readonly string[],
    actor: ActorContext,
  ): Promise<PromoType[]> {
    await this.repository.transaction(async (tx) => {
      const active = await this.repository.activeIds(tx);
      const same =
        ids.length === active.length &&
        new Set(ids).size === ids.length &&
        ids.every((id) => active.includes(id));
      if (!same) {
        throw new DomainException(ErrorCode.CONFLICT, {
          reason: 'promo_types_changed',
          active_count: active.length,
        });
      }
      for (const [position, id] of ids.entries()) {
        await this.repository.setSortOrder(id, position, tx);
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.PromoTypes,
          entityId: null,
          action: AuditAction.Reorder,
          diff: { ids: [...ids] },
        },
        tx,
      );
    });
    return this.list(ArchiveFilter.Active);
  }

  /**
   * Удаление: тип без истории удаляется, использованный в строках — архивируется.
   * Встроенные типы не удаляются и не архивируются (409 `CATALOG_ITEM_PROTECTED`).
   */
  async remove(
    id: string,
    actor: ActorContext,
  ): Promise<'deleted' | 'archived'> {
    const current = await this.get(id);
    if (current.is_system) {
      throw new DomainException(ErrorCode.CATALOG_ITEM_PROTECTED, {
        code: current.code,
      });
    }
    return this.repository.transaction(async (tx) => {
      if (await this.repository.isUsed(id, tx)) {
        if (current.archived_at === null) {
          await this.repository.setArchived(
            id,
            this.clock.now(),
            actor.actorId,
            tx,
          );
          await this.audit.record(
            {
              actor,
              entity: AuditEntity.PromoTypes,
              entityId: id,
              action: AuditAction.Archive,
            },
            tx,
          );
        }
        return 'archived';
      }
      await this.repository.remove(id, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.PromoTypes,
          entityId: id,
          action: AuditAction.Delete,
          diff: { code: current.code },
        },
        tx,
      );
      return 'deleted';
    });
  }

  async restore(id: string, actor: ActorContext): Promise<PromoType> {
    const current = await this.get(id);
    if (current.archived_at !== null) {
      await this.repository.transaction(async (tx) => {
        await this.repository.setArchived(id, null, actor.actorId, tx);
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.PromoTypes,
            entityId: id,
            action: AuditAction.Restore,
          },
          tx,
        );
      });
    }
    return this.get(id);
  }
}
