import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { BasketOperatorsService } from './basket-operators/basket-operators.service';
import type { Basket } from './dto/basket.dto';
import type { CreateBasketRequest } from './dto/basket-requests.dto';
import { BasketScheduleService } from './basket-schedule.service';
import { BASKET_CODE_UNIQUE } from './baskets.constants';
import { BasketsRepository } from './baskets.repository';
import { BasketsService } from './baskets.service';

/**
 * Создание корзины одной формой (BE-2.06): сама корзина, её операторы и сроки волн — в одной
 * транзакции. Ошибка в любой части — корзина не создаётся.
 */
@Injectable()
export class BasketCreationService {
  constructor(
    private readonly repository: BasketsRepository,
    private readonly baskets: BasketsService,
    private readonly schedules: BasketScheduleService,
    private readonly operators: BasketOperatorsService,
    private readonly audit: AuditService,
  ) {}

  async create(
    request: CreateBasketRequest,
    actor: ActorContext,
  ): Promise<Basket> {
    await this.baskets.assertOwner(request.owner_id);
    await this.operators.assertAssignable(request.operator_ids);
    const schedule =
      request.schedule === undefined
        ? null
        : await this.schedules.resolve(request.schedule);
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
            diff: {
              code: basket.code,
              name: basket.name,
              description: basket.description,
              owner_id: basket.ownerId,
              operator_ids: request.operator_ids,
            },
          },
          tx,
        );
        await this.operators.link(tx, basket.id, request.operator_ids, actor);
        if (schedule !== null) {
          await this.schedules.save(tx, basket.id, schedule, actor);
        }
        return basket.id;
      });
      return await this.baskets.get(id);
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
}
