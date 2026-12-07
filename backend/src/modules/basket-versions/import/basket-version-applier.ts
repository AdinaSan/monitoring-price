import { Injectable } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { ImportSessionsService } from '../../imports/import-sessions.service';
import type { ImportSessionView } from '../../imports/import-spec';
import type { PreparedImportRow } from '../../imports/import-summary';
import { SkusRepository } from '../../skus/skus.repository';
import { BasketVersionWriterRepository } from '../basket-version-writer.repository';
import { OurStorePricesWriter } from '../our-store-prices.writer';
import { toVersionRef } from '../basket-versions.mapper';
import { BasketVersionsRepository } from '../basket-versions.repository';
import type { ComparableItem } from '../comparison/version-comparison';
import {
  BASKET_IMPORT_SPEC,
  type BasketImportDetails,
  type BasketImportResult,
  type BasketImportValues,
} from './basket-import.kind';
import { findCatalogSkus } from './catalog-lookup';

/** Почему проверенный файл устарел (`details.reason` у 409 `IMPORT_OUTDATED`). */
export enum ImportOutdatedReason {
  ActiveVersionChanged = 'active_version_changed',
  SkuArchived = 'sku_archived',
}

type BasketImportView = ImportSessionView<
  BasketImportDetails,
  BasketImportResult
>;

function toItem(row: PreparedImportRow<BasketImportValues>): ComparableItem {
  const { values } = row;
  if (
    values.sku_id === null ||
    values.sku_code === null ||
    values.sales_volume === undefined ||
    values.sales_volume === null
  ) {
    throw new Error(`Import row ${row.rowNumber} is not applicable`);
  }
  return {
    sku_id: values.sku_id,
    sku_code: values.sku_code,
    sku_name: values.catalog_name ?? values.sku_code,
    our_price: values.our_price,
    our_regular_price: values.our_regular_price,
    our_promo_until: values.our_promo_until,
    sales_volume: values.sales_volume,
    purchase_price: values.purchase_price ?? null,
  };
}

/**
 * Применение загрузки версии корзины одной транзакцией: блокировки сессии и корзины,
 * повторная проверка (активная версия та же, SKU не ушли в архив), прежняя активная →
 * `superseded`, новая версия `active` с составом и секретной таблицей, цены наших магазинов
 * переходят по тем же SKU, а цены из колонок `K097…` файла их заменяют (BE-2.17), сессия → `applied`, аудит. Текущая волна не меняется:
 * она ссылается на свою версию (ТЗ §7, правило 5).
 */
@Injectable()
export class BasketVersionApplier {
  constructor(
    private readonly writer: BasketVersionWriterRepository,
    private readonly storePrices: OurStorePricesWriter,
    private readonly versions: BasketVersionsRepository,
    private readonly skus: SkusRepository,
    private readonly sessions: ImportSessionsService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async apply(
    basketId: string,
    view: BasketImportView,
    actor: ActorContext,
  ): Promise<void> {
    const rows = await this.sessions.rows(BASKET_IMPORT_SPEC, view.id);
    const items = rows.map(toItem);
    await this.writer.transaction(async (tx) => {
      if (await this.sessions.lockForApply(tx, view.id)) {
        return;
      }
      const basket = await this.writer.lockBasket(tx, basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      await this.assertStillValid(tx, basketId, view, items);
      const superseded = await this.writer.supersedeActive(
        tx,
        basketId,
        actor.actorId,
      );
      const version = await this.writer.insertActive(tx, {
        basketId,
        version: await this.writer.nextVersionNumber(tx, basketId),
        validFrom: view.details.valid_from,
        salesPeriodFrom: view.details.sales_period.from,
        salesPeriodTo: view.details.sales_period.to,
        actorId: actor.actorId,
        activatedAt: this.clock.now(),
      });
      await this.writer.insertItems(tx, version.id, items, actor.actorId);
      if (superseded !== undefined) {
        await this.writer.copyOurStorePrices(
          tx,
          superseded.id,
          version.id,
          actor.actorId,
        );
      }
      await this.storePrices.upsert(
        tx,
        version.id,
        rows.flatMap((row) =>
          row.values.sku_id === null
            ? []
            : row.values.store_prices.map((price) => ({
                skuId: row.values.sku_id ?? '',
                ourStoreId: price.our_store_id,
                price: price.price,
                regularPrice: price.regular_price,
              })),
        ),
        { actorId: actor.actorId, now: this.clock.now() },
      );
      const result: BasketImportResult = {
        version: toVersionRef(version),
        superseded_version:
          superseded === undefined ? null : toVersionRef(superseded),
        items_count: items.length,
      };
      await this.sessions.markApplied(
        tx,
        BASKET_IMPORT_SPEC,
        view.id,
        result,
        actor,
        version.id,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.BasketVersions,
          entityId: version.id,
          action: AuditAction.Import,
          diff: {
            basket_id: basketId,
            version: version.version,
            superseded_version_id: superseded?.id ?? null,
            items_count: items.length,
            import_id: view.id,
            file_name: view.fileName,
          },
        },
        tx,
      );
    });
  }

  private async assertStillValid(
    tx: DbExecutor,
    basketId: string,
    view: BasketImportView,
    items: readonly ComparableItem[],
  ): Promise<void> {
    const active = await this.versions.active(basketId, tx);
    if ((active?.id ?? null) !== view.baseVersionId) {
      throw new DomainException(ErrorCode.IMPORT_OUTDATED, {
        reason: ImportOutdatedReason.ActiveVersionChanged,
      });
    }
    const catalog = await findCatalogSkus(
      this.skus,
      items.map((item) => item.sku_code),
      tx,
    );
    const archived = items.filter(
      (item) => catalog.get(item.sku_code)?.archived !== false,
    );
    if (archived.length > 0) {
      throw new DomainException(ErrorCode.IMPORT_OUTDATED, {
        reason: ImportOutdatedReason.SkuArchived,
        codes: archived.map((item) => item.sku_code),
      });
    }
  }
}
