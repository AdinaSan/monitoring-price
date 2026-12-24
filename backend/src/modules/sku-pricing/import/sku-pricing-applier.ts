import { Injectable } from '@nestjs/common';
import { ImportRowAction } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { findCatalogSkus } from '../../basket-versions/import/catalog-lookup';
import { ImportSessionsService } from '../../imports/import-sessions.service';
import type { ImportSessionView } from '../../imports/import-spec';
import { SkusRepository } from '../../skus/skus.repository';
import { SkuSalesRepository } from '../sku-sales.repository';
import {
  priceKey,
  samePrice,
  sameSales,
  type SalesEntry,
  type StorePriceEntry,
  type WriteStamp,
} from '../sku-pricing.types';
import { SkuStorePricesRepository } from '../sku-store-prices.repository';
import type { PricingRow } from './pricing-summary';
import { PricingSheet } from './sku-pricing.columns';
import {
  SKU_PRICING_IMPORT_SPEC,
  type SkuPricingImportDetails,
  type SkuPricingImportResult,
} from './sku-pricing.kind';

/** Почему проверенный файл устарел (`details.reason` у 409 `IMPORT_OUTDATED`). */
export enum PricingOutdatedReason {
  SkuArchived = 'sku_archived',
  StoreArchived = 'store_archived',
}

type PricingView = ImportSessionView<
  SkuPricingImportDetails,
  SkuPricingImportResult
>;
type Written = NonNullable<SkuPricingImportResult['prices']>;

const outdated = (reason: PricingOutdatedReason) =>
  new DomainException(ErrorCode.IMPORT_OUTDATED, { reason });

function toPriceEntry({ rowNumber, values }: PricingRow): StorePriceEntry {
  if (
    values.our_store_id === null ||
    values.sku_id === null ||
    values.price === null
  ) {
    throw new Error(`Import row ${rowNumber} is not applicable`);
  }
  return {
    ourStoreId: values.our_store_id,
    skuId: values.sku_id,
    price: values.price,
    regularPrice: values.regular_price,
    promoUntil: values.promo_until,
  };
}

function toSalesEntry(
  { rowNumber, values }: PricingRow,
  details: SkuPricingImportDetails,
): SalesEntry {
  if (values.sku_id === null || typeof values.sales_volume !== 'number') {
    throw new Error(`Import row ${rowNumber} is not applicable`);
  }
  return {
    skuId: values.sku_id,
    salesQty: values.sales_volume,
    purchasePrice: values.purchase_price ?? null,
    periodFrom: details.sales_period?.from ?? null,
    periodTo: details.sales_period?.to ?? null,
  };
}

/** Новые, изменённые и совпавшие записи — относительно того, что в БД в момент записи. */
function splitByChange<T>(
  entries: readonly T[],
  current: (entry: T) => T | undefined,
  same: (left: T, right: T) => boolean,
): { changed: T[]; written: Written } {
  const created = entries.filter((entry) => current(entry) === undefined);
  const updated = entries.filter((entry) => {
    const before = current(entry);
    return before !== undefined && !same(before, entry);
  });
  return {
    changed: [...created, ...updated],
    written: {
      created: created.length,
      updated: updated.length,
      unchanged: entries.length - created.length - updated.length,
    },
  };
}

/**
 * Применение «Цен и продаж» одной транзакцией: блокировка сессии, повторная проверка (SKU и
 * магазины не ушли в архив), запись изменившихся строк. Чего нет в файле — не удаляется;
 * тот же файл повторно ничего не меняет.
 */
@Injectable()
export class SkuPricingApplier {
  constructor(
    private readonly prices: SkuStorePricesRepository,
    private readonly sales: SkuSalesRepository,
    private readonly skus: SkusRepository,
    private readonly sessions: ImportSessionsService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async apply(view: PricingView, actor: ActorContext): Promise<void> {
    const rows = await this.sessions.rows(SKU_PRICING_IMPORT_SPEC, view.id);
    const stamp = { actorId: actor.actorId, now: this.clock.now() };
    const has = (sheet: PricingSheet) =>
      view.details.sheets.some((item) => item.sheet === sheet);
    const rowsOf = (sheet: PricingSheet) =>
      rows.filter(
        (row) =>
          row.values.sheet === sheet && row.action !== ImportRowAction.Invalid,
      );
    await this.prices.transaction(async (tx) => {
      if (await this.sessions.lockForApply(tx, view.id)) return;
      await this.assertStillValid(tx, rows);
      const result: SkuPricingImportResult = {
        prices: has(PricingSheet.Prices)
          ? await this.writePrices(
              tx,
              rowsOf(PricingSheet.Prices).map(toPriceEntry),
              stamp,
            )
          : null,
        sales: has(PricingSheet.Sales)
          ? await this.writeSales(
              tx,
              rowsOf(PricingSheet.Sales).map((row) =>
                toSalesEntry(row, view.details),
              ),
              view.details.keeps_purchase,
              stamp,
            )
          : null,
      };
      await this.sessions.markApplied(
        tx,
        SKU_PRICING_IMPORT_SPEC,
        view.id,
        result,
        actor,
      );
      await this.recordAudit(tx, view, result, actor);
    });
  }

  private async writePrices(
    tx: DbExecutor,
    entries: readonly StorePriceEntry[],
    stamp: WriteStamp,
  ): Promise<Written> {
    const keyOf = (entry: StorePriceEntry) =>
      priceKey(entry.ourStoreId, entry.skuId);
    const stored = await this.prices.storedInStores(
      [...new Set(entries.map((entry) => entry.ourStoreId))],
      tx,
    );
    const current = new Map(stored.map((entry) => [keyOf(entry), entry]));
    const { changed, written } = splitByChange(
      entries,
      (entry) => current.get(keyOf(entry)),
      samePrice,
    );
    await this.prices.upsert(tx, changed, stamp);
    return written;
  }

  private async writeSales(
    tx: DbExecutor,
    entries: readonly SalesEntry[],
    keepsPurchase: boolean,
    stamp: WriteStamp,
  ): Promise<Written> {
    const current = new Map(
      (await this.sales.stored(tx)).map((entry) => [entry.skuId, entry]),
    );
    const next = keepsPurchase
      ? entries.map((entry) => ({
          ...entry,
          purchasePrice: current.get(entry.skuId)?.purchasePrice ?? null,
        }))
      : entries;
    const { changed, written } = splitByChange(
      next,
      (entry) => current.get(entry.skuId),
      sameSales,
    );
    await this.sales.upsert(tx, changed, stamp);
    return written;
  }

  private async assertStillValid(
    tx: DbExecutor,
    rows: readonly PricingRow[],
  ): Promise<void> {
    const codes = rows.flatMap((row) => row.values.sku_code ?? []);
    const skuByCode = await findCatalogSkus(this.skus, codes, tx);
    if (codes.some((code) => skuByCode.get(code)?.archived !== false)) {
      throw outdated(PricingOutdatedReason.SkuArchived);
    }
    const active = new Set(
      (await this.prices.allStores(tx))
        .filter((store) => store.archivedAt === null)
        .map((store) => store.id),
    );
    const storeIds = rows.flatMap((row) => row.values.our_store_id ?? []);
    if (storeIds.some((id) => !active.has(id))) {
      throw outdated(PricingOutdatedReason.StoreArchived);
    }
  }

  /** В аудит — счётчики по каждой таблице: отчёт по строкам до 40 000 записей не пишем. */
  private async recordAudit(
    tx: DbExecutor,
    view: PricingView,
    result: SkuPricingImportResult,
    actor: ActorContext,
  ): Promise<void> {
    const parts = [
      [AuditEntity.SkuStorePrices, result.prices],
      [AuditEntity.SkuSales, result.sales],
    ] as const;
    for (const [entity, written] of parts) {
      if (written === null) continue;
      await this.audit.record(
        {
          actor,
          entity,
          entityId: null,
          action: AuditAction.Import,
          diff: { ...written, file_name: view.fileName },
        },
        tx,
      );
    }
  }
}
