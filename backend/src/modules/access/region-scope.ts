import { inArray, type SQL, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';

/** Причина 403 в `details.reason`, когда регион чужой. */
export const FOREIGN_REGION_REASON = 'region_not_allowed';

/**
 * Зона видимости пользователя по регионам. Сервисы получают её из `AdminPrincipal`
 * и обязаны (1) фильтровать списки через `whereRegion(column)`, (2) проверять доступ
 * к конкретному объекту через `assertRegion(regionId)` — 403 `FORBIDDEN` для чужого региона.
 * Объект без HTTP: годится и для фоновых задач, и для тестов.
 */
export class RegionScope {
  private constructor(
    readonly allRegions: boolean,
    private readonly regionIds: ReadonlySet<string>,
  ) {}

  /** Все регионы (суперадмин). */
  static all(): RegionScope {
    return new RegionScope(true, new Set());
  }

  /** Только перечисленные регионы (менеджер, утверждающий). */
  static assigned(regionIds: Iterable<string>): RegionScope {
    return new RegionScope(false, new Set(regionIds));
  }

  /** Назначенные регионы; для `all` — пустой список (смотрите `allRegions`). */
  get assignedRegionIds(): string[] {
    return [...this.regionIds];
  }

  includes(regionId: string): boolean {
    return this.allRegions || this.regionIds.has(regionId);
  }

  /** 403 `FORBIDDEN`, если регион вне зоны видимости. */
  assertRegion(regionId: string): void {
    if (!this.includes(regionId)) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: FOREIGN_REGION_REASON,
        region_id: regionId,
      });
    }
  }

  /**
   * Условие для WHERE по колонке региона: `undefined` — без ограничения (все регионы),
   * пустой список регионов — ложное условие (ничего не видно).
   */
  whereRegion(column: PgColumn): SQL | undefined {
    if (this.allRegions) {
      return undefined;
    }
    return this.regionIds.size > 0
      ? inArray(column, [...this.regionIds])
      : sql`false`;
  }
}
