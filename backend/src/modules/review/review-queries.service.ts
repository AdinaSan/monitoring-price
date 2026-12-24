import { Injectable } from '@nestjs/common';
import { RowStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RegionScope } from '../access/region-scope';
import { waveNumberLabel } from '../app-rows/presenters/app-task.mapper';
import { RowPhotosView } from '../app-rows/presenters/row-photos';
import { PreviousPricesRepository } from '../app-rows/queries/previous-prices.repository';
import { deviationPercent } from './domain/deviation';
import { EMPTY_ROW_COUNTS, sendBlock } from './domain/market-rules';
import type {
  ReviewRow,
  ReviewRowsQuery,
  ReviewStore,
  ReviewStoresQuery,
} from './dto/review-views.dto';
import { MarketReviewService } from './market-review.service';
import { ReviewRowFilter } from './review.enums';
import { ReviewQueriesRepository } from './review-queries.repository';

type RowRecord = Awaited<ReturnType<ReviewQueriesRepository['rows']>>[number];

const FILTERS: Readonly<Record<ReviewRowFilter, (row: RowRecord) => boolean>> =
  {
    [ReviewRowFilter.All]: () => true,
    [ReviewRowFilter.Warnings]: ({ row }) => row.warnings.length > 0,
    [ReviewRowFilter.NotChecked]: ({ row }) =>
      row.status === RowStatus.Entered ||
      row.status === RowStatus.Actual ||
      row.status === RowStatus.Attention,
    [ReviewRowFilter.Rework]: ({ row }) => row.status === RowStatus.Rework,
  };

/** Экран «Проверка»: маркеты волны и строки маркета (BE-5.01, BE-5.02). */
@Injectable()
export class ReviewQueriesService {
  constructor(
    private readonly queries: ReviewQueriesRepository,
    private readonly markets: MarketReviewService,
    private readonly previous: PreviousPricesRepository,
    private readonly photos: RowPhotosView,
  ) {}

  async stores(
    query: ReviewStoresQuery,
    viewer: { actorId: string; scope: RegionScope; fourEyesExempt?: boolean },
  ): Promise<ReviewStore[]> {
    const records = await this.queries.stores({
      waveId: query.wave_id,
      status: query.status,
      regionId: query.region_id,
      scope: viewer.scope,
    });
    const counts = await this.queries.rowCounts(records.map((r) => r.task.id));
    return Promise.all(
      records.map(async (record) => {
        const { task } = record;
        const rows = counts.get(task.id) ?? EMPTY_ROW_COUNTS;
        const total = Object.values(rows).reduce((sum, n) => sum + n, 0);
        return {
          task_id: task.id,
          version: task.version,
          wave_number: waveNumberLabel(record.waveYear, record.waveNumber),
          store: {
            id: task.storeId,
            name: record.storeName,
            chain_name: record.chainName,
            kind: record.chainKind,
          },
          region_id: task.regionId,
          status: task.status,
          operator:
            task.operatorId === null || record.operatorName === null
              ? null
              : { id: task.operatorId, full_name: record.operatorName },
          collected_at: task.collectedAt?.toISOString() ?? null,
          sent_to_approval_at: task.sentToApprovalAt?.toISOString() ?? null,
          sent_to_approval_by:
            task.sentToApprovalBy === null || record.senderName === null
              ? null
              : { id: task.sentToApprovalBy, full_name: record.senderName },
          approved_at: task.approvedAt?.toISOString() ?? null,
          rows: {
            total,
            not_marked: rows[RowStatus.NotMarked],
            actual: rows[RowStatus.Actual],
            entered: rows[RowStatus.Entered],
            attention: rows[RowStatus.Attention],
            rework: rows[RowStatus.Rework],
            office_checked: rows[RowStatus.OfficeChecked],
          },
          send_block: sendBlock(task, rows),
          // Суперадмин утверждает готовый маркет сразу, без отдельной передачи (Q-62).
          approve_block:
            viewer.fourEyesExempt === true && sendBlock(task, rows) === null
              ? null
              : await this.markets.approvalBlock(
                  task,
                  viewer.actorId,
                  viewer.fourEyesExempt,
                ),
        };
      }),
    );
  }

  async rows(
    taskId: string,
    query: ReviewRowsQuery,
    scope: RegionScope,
  ): Promise<ReviewRow[]> {
    const task = await this.queries.task(taskId);
    if (task === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    scope.assertRegion(task.regionId);
    const records = (await this.queries.rows(taskId)).filter(
      FILTERS[query.filter],
    );
    const ids = records.map(({ row }) => row.id);
    const [previous, photos, ourPrices] = await Promise.all([
      this.previous.forRows(ids),
      this.photos.forRows(ids),
      this.queries.ourPrices(taskId),
    ]);
    return records.map((record) => {
      const { row } = record;
      const past = previous.get(row.id);
      return {
        id: row.id,
        version: row.version,
        status: row.status,
        sku: {
          id: row.skuId,
          code: record.skuCode,
          name: record.skuName,
          pack_qty: record.packQty,
          pack_unit: record.packUnit,
        },
        category:
          record.categoryId === null || record.categoryRu === null
            ? null
            : {
                id: record.categoryId,
                name_ru: record.categoryRu,
                name_uz: record.categoryUz,
                name_en: record.categoryEn,
              },
        availability: row.availability,
        shelf_price: row.shelfPrice,
        regular_price: row.regularPrice,
        card_price: row.cardPrice,
        is_promo: row.isPromo,
        promo_type_id: row.promoTypeId,
        price_per_our_pack: row.pricePerOurPack,
        bazaar_avg_price: row.bazaarAvgPrice,
        analog_brand: row.analogBrand,
        analog_description: row.analogDescription,
        comment: row.comment,
        warnings: [...row.warnings],
        our_price: ourPrices.get(row.id) ?? null,
        previous_price: past?.shelfPrice ?? null,
        previous_collected_at: past?.collectedAt.toISOString() ?? null,
        deviation_percent: deviationPercent(row.shelfPrice, past?.shelfPrice),
        photos: photos.get(row.id) ?? [],
        entered_at: row.enteredAt?.toISOString() ?? null,
        reviewed_at: row.reviewedAt?.toISOString() ?? null,
      };
    });
  }
}
