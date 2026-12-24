import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { ParametersService } from '../parameters/parameters.service';
import type { Basket } from './dto/basket.dto';
import type { PutBasketScheduleRequest } from './dto/basket-schedule-request.dto';
import { COLLECTION_DAYS_PARAMETER } from './baskets.constants';
import { BasketsRepository, type ScheduleRow } from './baskets.repository';
import { BasketsService } from './baskets.service';
import { type ScheduleValues, scheduleValuesOf } from './schedule-values';

type ScheduleToSave = ScheduleValues & { isActive: boolean };

const SCHEDULE_FIELDS = [
  'frequency',
  'start_date',
  'start_weekday',
  'collection_days',
  'is_active',
] as const;

function scheduleView(schedule: ScheduleRow | null) {
  return {
    frequency: schedule?.frequency ?? null,
    start_date: schedule?.startDate ?? null,
    start_weekday: schedule?.startWeekday ?? null,
    collection_days: schedule?.collectionDays ?? null,
    is_active: schedule?.isActive ?? null,
  };
}

/**
 * Расписание волн корзины (BE-2.06, BE-2.14). Хранится одно на корзину; изменение действует
 * со следующей волны (уже созданная волна хранит свои старт и срок).
 */
@Injectable()
export class BasketScheduleService {
  constructor(
    private readonly repository: BasketsRepository,
    private readonly baskets: BasketsService,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
  ) {}

  async put(
    basketId: string,
    request: PutBasketScheduleRequest,
    actor: ActorContext,
  ): Promise<Basket> {
    const schedule = await this.resolve(request);
    await this.repository.transaction(async (tx) => {
      const basket = await this.repository.lock(tx, basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      await this.save(tx, basketId, schedule, actor);
    });
    return this.baskets.get(basketId);
  }

  /** Запрос → сохраняемые значения; срок по умолчанию — из параметров системы. */
  async resolve(request: PutBasketScheduleRequest): Promise<ScheduleToSave> {
    const defaultDays = await this.parameters.getInteger(
      COLLECTION_DAYS_PARAMETER[request.frequency],
    );
    return {
      ...scheduleValuesOf(request, defaultDays),
      isActive: request.is_active,
    };
  }

  /** Записывает расписание и аудит в транзакции вызывающего (корзина уже заблокирована). */
  async save(
    tx: DbExecutor,
    basketId: string,
    schedule: ScheduleToSave,
    actor: ActorContext,
  ): Promise<void> {
    const before = (await this.baskets.require(basketId, tx)).schedule;
    await this.repository.upsertSchedule(tx, {
      basketId,
      ...schedule,
      updatedBy: actor.actorId,
    });
    const after = (await this.baskets.require(basketId, tx)).schedule;
    const diff = diffFields(
      scheduleView(before),
      scheduleView(after),
      SCHEDULE_FIELDS,
    );
    if (Object.keys(diff).length > 0) {
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.BasketSchedules,
          entityId: basketId,
          action: before === null ? AuditAction.Create : AuditAction.Update,
          diff,
        },
        tx,
      );
    }
  }
}
