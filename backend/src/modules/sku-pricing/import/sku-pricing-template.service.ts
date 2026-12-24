import { Injectable } from '@nestjs/common';
import { Clock } from '../../../common/time/clock';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import {
  columnHelpRows,
  fileLimitsNote,
  helpSheet,
  templateHeader,
} from '../../imports/template/import-template';
import { SkuStorePricesRepository } from '../sku-store-prices.repository';
import {
  EXAMPLE_STORE_CODE,
  PRICE_COLUMN_HELP,
  PRICE_COLUMN_WIDTHS,
  priceExampleRows,
  PRICING_NOTES,
  PRICING_TEMPLATE_SHEETS,
  SALES_COLUMN_HELP,
  SALES_COLUMN_WIDTHS,
  SALES_EXAMPLE_ROWS,
  STORES_HEADER,
  STORES_WIDTHS,
} from './sku-pricing-template';
import { PRICE_COLUMNS, SALES_COLUMNS } from './sku-pricing.columns';

/** Шаблон «Цены и продажи»: два листа данных, примеры, коды магазинов и инструкция. */
@Injectable()
export class SkuPricingTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly prices: SkuStorePricesRepository,
    private readonly clock: Clock,
  ) {}

  async build(): Promise<Buffer> {
    const stores = (await this.prices.allStores()).filter(
      (store) => store.archivedAt === null,
    );
    const priceHeaders = PRICE_COLUMNS.map(templateHeader);
    const salesHeaders = SALES_COLUMNS.map(templateHeader);
    return this.writer.write([
      {
        name: PRICING_TEMPLATE_SHEETS.prices,
        rows: [priceHeaders],
        headerRows: 1,
        columnWidths: PRICE_COLUMN_WIDTHS,
      },
      {
        name: PRICING_TEMPLATE_SHEETS.sales,
        rows: [salesHeaders],
        headerRows: 1,
        columnWidths: SALES_COLUMN_WIDTHS,
      },
      {
        name: PRICING_TEMPLATE_SHEETS.pricesExample,
        rows: [
          priceHeaders,
          ...priceExampleRows(
            stores[0]?.code ?? EXAMPLE_STORE_CODE,
            this.clock.now(),
          ),
        ],
        headerRows: 1,
        columnWidths: PRICE_COLUMN_WIDTHS,
      },
      {
        name: PRICING_TEMPLATE_SHEETS.salesExample,
        rows: [salesHeaders, ...SALES_EXAMPLE_ROWS],
        headerRows: 1,
        columnWidths: SALES_COLUMN_WIDTHS,
      },
      {
        name: PRICING_TEMPLATE_SHEETS.stores,
        rows: [
          STORES_HEADER,
          ...stores.map((store) => [store.code, store.name]),
        ],
        headerRows: 1,
        columnWidths: STORES_WIDTHS,
      },
      helpSheet(
        [
          ...columnHelpRows(PRICE_COLUMNS, PRICE_COLUMN_HELP),
          ...columnHelpRows(SALES_COLUMNS, SALES_COLUMN_HELP),
        ],
        [...PRICING_NOTES, fileLimitsNote()],
      ),
    ]);
  }
}
