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
import type { DbExecutor } from '../../database/database.types';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { ParametersService } from '../parameters/parameters.service';
import type { BasketOwnerCandidateList } from './dto/basket-owners.dto';
import type { Basket } from './dto/basket.dto';
import type {
  CreateBasketRequest,
  ListBasketsQuery,
  UpdateBasketRequest,
} from './dto/basket-requests.dto';
import {
  BASKET_CODE_UNIQUE,
  COLLECTION_DAYS_PARAMETER,
} from './baskets.constants';
import { toBasket } from './baskets.mapper';
import {
  type BasketRecord,
  type BasketRow,
  BasketsRepository,
} from './baskets.repository';

const AUDITED_FIELDS = ['name', 'description', 'owner_id'] as const;

function auditView(basket: BasketRow) {
  return {
    name: basket.name,
    description: basket.description,
    owner_id: basket.ownerId,
  };
}

/**
 * Корзины (BE-2.06): список, карточка, создание, изменение, архив. Изменения действуют
 * со следующей волны: генератор читает корзину в момент создания волны.
 */
@Injectable()
export class BasketsService {
  constructor(
    private readonly repository: BasketsRepository,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(query: ListBasketsQuery): Promise<Paginated<Basket>> {
    const { rows, total } = await this.repository.list({
      archive: query.archive,
      search: query.q,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: await Promise.all(rows.map((row) => this.present(row))),
      meta: toPaginationMeta(query, total),
    };
  }

  /** Сотрудники офиса, которых можно назначить ответственными (те же, что принимает `assertOwner`). */
  async ownerCandidates(): Promise<BasketOwnerCandidateList> {
    const rows = await this.repository.listOwnerCandidates();
    return {
      items: rows.map((row) => ({
        id: row.id,
        full_name: row.fullName,
        role: row.role,
      })),
    };
  }

  async get(id: string): Promise<Basket> {
    return this.present(await this.require(id));
  }

  async create(
    request: CreateBasketRequest,
    actor: ActorContext,
  ): Promise<Basket> {
    await this.assertOwner(request.owner_id);
    try {
      const id = await this.repository.transaction(async (tx) => {
        const basket = await this.repository.insert(tx, {
          code: request.code,
          name: request.name,
          description: request.description ?? null,
          ownerId: request.owner_id ?? null,
          updatedBy: actor.actorId,
        });
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Baskets,
            entityId: basket.id,
            action: AuditAction.Create,
            diff: { code: basket.code, ...auditView(basket) },
          },
          tx,
        );
        return basket.id;
      });
      return await this.get(id);
    } catch (error: unknown) {
      if (uniqueViolationConstraint(error) === BASKET_CODE_UNIQUE) {
        throw new DomainException(
          ErrorCode.BASKET_CODE_TAKEN,
          { field: 'code' },
          { cause: error },
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    request: UpdateBasketRequest,
    actor: ActorContext,
  ): Promise<Basket> {
    if (request.owner_id !== undefined && request.owner_id !== null) {
      await this.assertOwner(request.owner_id);
    }
    await this.mutate(id, actor, AuditAction.Update, (before) => {
      if (before.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      return {
        name: request.name,
        description: request.description,
        ownerId: request.owner_id,
      };
    });
    return this.get(id);
  }

  async setArchived(
    id: string,
    archived: boolean,
    actor: ActorContext,
  ): Promise<Basket> {
    const action = archived ? AuditAction.Archive : AuditAction.Restore;
    await this.mutate(id, actor, action, (before) =>
      (before.archivedAt !== null) === archived
        ? null
        : { archivedAt: archived ? this.clock.now() : null },
    );
    return this.get(id);
  }

  /** 404, если корзины нет. */
  async require(id: string, executor?: DbExecutor): Promise<BasketRecord> {
    const record = await this.repository.find(id, executor);
    if (record === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return record;
  }

  async present(record: BasketRecord): Promise<Basket> {
    const days =
      record.schedule === null
        ? null
        : await this.parameters.getInteger(
            COLLECTION_DAYS_PARAMETER[record.schedule.frequency],
          );
    return toBasket(record, days);
  }

  /** Блокирует корзину, применяет patch (null — нечего менять, идемпотентно) и пишет аудит. */
  private async mutate(
    id: string,
    actor: ActorContext,
    action: AuditAction,
    patchOf: (before: BasketRow) => Partial<BasketRow> | null,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const before = await this.repository.lock(tx, id);
      if (before === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      const patch = patchOf(before);
      if (patch === null) {
        return;
      }
      await this.repository.update(tx, id, {
        ...patch,
        updatedBy: actor.actorId,
      });
      const after = (await this.repository.lock(tx, id)) ?? before;
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Baskets,
          entityId: id,
          action,
          diff:
            action === AuditAction.Update
              ? diffFields(auditView(before), auditView(after), AUDITED_FIELDS)
              : diffFields(
                  { archived_at: before.archivedAt?.toISOString() ?? null },
                  { archived_at: after.archivedAt?.toISOString() ?? null },
                  ['archived_at'],
                ),
        },
        tx,
      );
    });
  }

  private async assertOwner(ownerId: string | undefined): Promise<void> {
    if (
      ownerId !== undefined &&
      !(await this.repository.isActiveOfficeUser(ownerId))
    ) {
      throw new DomainException(ErrorCode.NOT_FOUND, { field: 'owner_id' });
    }
  }
}
