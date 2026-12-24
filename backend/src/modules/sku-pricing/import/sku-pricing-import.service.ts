import { Injectable } from '@nestjs/common';
import { ImportStatus, SystemParameterKey } from '../../../common/enums';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { XlsxReader } from '../../../common/xlsx/xlsx.ports';
import { XlsxFileError } from '../../../common/xlsx/xlsx.types';
import { AppConfigService } from '../../../config/app-config.service';
import { findCatalogSkus } from '../../basket-versions/import/catalog-lookup';
import { readText } from '../../imports/cells/cell-parsers';
import type { ImportTable } from '../../imports/columns/import-table';
import {
  ImportRowFilter,
  type ImportSessionQuery,
} from '../../imports/dto/import-session.dto';
import { ImportSessionsService } from '../../imports/import-sessions.service';
import { IMPORT_FIRST_PAGE } from '../../imports/imports.constants';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  importFileInvalid,
  requireXlsxUpload,
  type UploadedXlsxFile,
} from '../../imports/upload/uploaded-file';
import { ParametersService } from '../../parameters/parameters.service';
import { SkusRepository } from '../../skus/skus.repository';
import { formatLocalDate } from '../../waves/schedule/local-date';
import { localDateOf } from '../../waves/schedule/time-zone';
import type {
  SkuPricingImportForm,
  SkuPricingImportSession,
} from '../dto/sku-pricing-import.dto';
import { SkuSalesRepository } from '../sku-sales.repository';
import { priceKey } from '../sku-pricing.types';
import { SkuStorePricesRepository } from '../sku-store-prices.repository';
import { normalizeStoreCode } from '../store-code';
import { checkPriceRows } from './price-rows';
import { type PricingTables, readPricingSheets } from './pricing-sheets';
import {
  codesWithIssue,
  mergeRows,
  missingPriceColumns,
  type PricingRow,
  sheetReport,
  summaryTable,
} from './pricing-summary';
import { resolvePricingPeriod } from './sales-period';
import { checkSalesRows } from './sales-rows';
import { SkuPricingApplier } from './sku-pricing-applier';
import { PriceColumn, PricingSheet, SalesColumn } from './sku-pricing.columns';
import { SKU_PRICING_IMPORT_SPEC } from './sku-pricing.kind';

const FIRST_PAGE: ImportSessionQuery = {
  ...IMPORT_FIRST_PAGE,
  filter: ImportRowFilter.All,
};

/** Коды SAP листа — чтобы одним запросом найти SKU справочника. */
function skuCodes<K extends string>(
  table: ImportTable<K> | null,
  key: K,
): string[] {
  return (table?.rows ?? []).flatMap((row) => {
    const code = readText(row.cells.get(key) ?? null);
    return code.ok && code.value !== null ? [code.value] : [];
  });
}

/**
 * Загрузка «Цен и продаж» (Q-61): один файл на все корзины, листы «Цены» и «Продажи» (или один
 * из них) → проверка и отчёт по строкам → применение одной транзакцией, только без ошибок.
 */
@Injectable()
export class SkuPricingImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly prices: SkuStorePricesRepository,
    private readonly sales: SkuSalesRepository,
    private readonly skus: SkusRepository,
    private readonly sessions: ImportSessionsService,
    private readonly applier: SkuPricingApplier,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async upload(
    file: UploadedXlsxFile | undefined,
    form: SkuPricingImportForm,
    actor: ActorContext,
  ): Promise<SkuPricingImportSession> {
    const upload = requireXlsxUpload(file);
    const tables = await this.readTables(upload);
    const skuByCode = await findCatalogSkus(this.skus, [
      ...skuCodes(tables.prices, PriceColumn.SapCode),
      ...skuCodes(tables.sales, SalesColumn.SapCode),
    ]);
    const priceRows =
      tables.prices === null
        ? []
        : await this.checkPrices(tables.prices, skuByCode);
    const period =
      tables.sales === null
        ? null
        : resolvePricingPeriod(form, tables.sales, this.today());
    const salesRows: PricingRow[] =
      tables.sales === null || period === null
        ? []
        : checkSalesRows({
            table: tables.sales,
            skuByCode,
            currentBySku: new Map(
              (await this.sales.stored()).map((entry) => [entry.skuId, entry]),
            ),
            period: period.period,
          });
    const rows = mergeRows(priceRows, salesRows);
    const id = await this.sessions.create(
      SKU_PRICING_IMPORT_SPEC,
      {
        table: summaryTable(tables.prices, tables.sales),
        fileName: upload.originalname,
        fileSize: upload.size,
        fileIssues: [
          ...(tables.prices === null ? [] : missingPriceColumns(tables.prices)),
          ...(period?.issues ?? []),
        ],
        details: {
          sheets: [
            ...(tables.prices === null
              ? []
              : [sheetReport(PricingSheet.Prices, tables.prices, priceRows)]),
            ...(tables.sales === null
              ? []
              : [sheetReport(PricingSheet.Sales, tables.sales, salesRows)]),
          ],
          sales_period: period?.period ?? null,
          keeps_purchase:
            tables.sales !== null &&
            !tables.sales.columns.has(SalesColumn.PurchasePrice),
          unknown_store_codes: codesWithIssue(
            rows,
            ImportIssueCode.OurStoreNotFound,
          ),
          unknown_sku_codes: codesWithIssue(rows, ImportIssueCode.SkuNotFound),
        },
      },
      rows,
      actor,
    );
    return this.get(id, FIRST_PAGE);
  }

  async get(
    id: string,
    query: ImportSessionQuery,
  ): Promise<SkuPricingImportSession> {
    const view = await this.sessions.load(SKU_PRICING_IMPORT_SPEC, id);
    const base = await this.sessions.present(
      SKU_PRICING_IMPORT_SPEC,
      view,
      query,
    );
    return {
      ...base,
      rows: {
        ...base.rows,
        // В сессии строки двух листов нумеруются подряд; пользователю нужен номер на листе.
        items: base.rows.items.map((row) => ({
          ...row,
          row_number: row.values.sheet_row,
        })),
      },
      ...view.details,
      result: view.result,
    };
  }

  /** Применение: только без ошибок (409 `IMPORT_HAS_ERRORS`); повтор возвращает ту же сессию. */
  async apply(
    id: string,
    actor: ActorContext,
  ): Promise<SkuPricingImportSession> {
    const view = await this.sessions.load(SKU_PRICING_IMPORT_SPEC, id);
    if (view.status !== ImportStatus.Applied) {
      this.sessions.assertApplicable(view);
      await this.applier.apply(view, actor);
    }
    return this.get(id, FIRST_PAGE);
  }

  discard(id: string, actor: ActorContext): Promise<void> {
    return this.sessions.discard(SKU_PRICING_IMPORT_SPEC, id, actor);
  }

  private async readTables(upload: UploadedXlsxFile): Promise<PricingTables> {
    try {
      return readPricingSheets(await this.reader.read(upload.buffer));
    } catch (error: unknown) {
      throw error instanceof XlsxFileError ? importFileInvalid(error) : error;
    }
  }

  private async checkPrices(
    table: ImportTable<PriceColumn>,
    skuByCode: Awaited<ReturnType<typeof findCatalogSkus>>,
  ): Promise<PricingRow[]> {
    const [stores, thresholdPercent] = await Promise.all([
      this.prices.allStores(),
      this.parameters.getInteger(
        SystemParameterKey.PriceDeviationThresholdPercent,
      ),
    ]);
    const stored = await this.prices.storedInStores(
      stores.map((store) => store.id),
    );
    return checkPriceRows({
      table,
      storeByCode: new Map(
        stores.map((store) => [normalizeStoreCode(store.code), store]),
      ),
      skuByCode,
      currentByKey: new Map(
        stored.map((entry) => [priceKey(entry.ourStoreId, entry.skuId), entry]),
      ),
      thresholdPercent,
    });
  }

  private today(): string {
    return formatLocalDate(
      localDateOf(this.clock.now(), this.config.get('APP_TZ')),
    );
  }
}
