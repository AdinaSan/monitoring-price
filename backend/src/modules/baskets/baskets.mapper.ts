import type { Basket, BasketSchedule } from './dto/basket.dto';
import type { BasketRecord, ScheduleRow } from './baskets.repository';
import { endDateOf } from './schedule-values';

export function toBasketSchedule(
  schedule: ScheduleRow,
  collectionDaysDefault: number,
): BasketSchedule {
  return {
    frequency: schedule.frequency,
    start_date: schedule.startDate,
    end_date: endDateOf(schedule.startDate, schedule.collectionDays),
    start_weekday: schedule.startWeekday,
    collection_days: schedule.collectionDays,
    collection_days_default: collectionDaysDefault,
    is_active: schedule.isActive,
    updated_at: schedule.updatedAt.toISOString(),
  };
}

/**
 * Корзина для API. `collectionDaysDefault` — срок по умолчанию для частоты расписания
 * (параметр системы); null, если расписания нет.
 */
export function toBasket(
  record: BasketRecord,
  collectionDaysDefault: number | null,
): Basket {
  const { basket, schedule, version } = record;
  return {
    id: basket.id,
    code: basket.code,
    name: basket.name,
    kind: basket.kind,
    composition: basket.composition,
    set_code: basket.setCode,
    description: basket.description,
    owner:
      basket.ownerId === null || record.ownerName === null
        ? null
        : { id: basket.ownerId, full_name: record.ownerName },
    schedule:
      schedule === null || collectionDaysDefault === null
        ? null
        : toBasketSchedule(schedule, collectionDaysDefault),
    active_version:
      version === null
        ? null
        : {
            id: version.id,
            version: version.version,
            valid_from: version.validFrom,
            sales_period_from: version.salesPeriodFrom,
            sales_period_to: version.salesPeriodTo,
            items_count: record.itemsCount,
          },
    competitors_count: record.competitorsCount,
    stores_count: record.storesCount,
    collectable_stores_count: record.coverage.collectableStores,
    uncollected_chains: record.coverage.uncollectedChains.map((chain) => ({
      id: chain.id,
      name: chain.name,
      stores_count: chain.storesCount,
    })),
    operators: record.operators.map((operator) => ({
      id: operator.id,
      full_name: operator.fullName,
    })),
    archived_at: basket.archivedAt?.toISOString() ?? null,
    created_at: basket.createdAt.toISOString(),
    updated_at: basket.updatedAt.toISOString(),
  };
}
