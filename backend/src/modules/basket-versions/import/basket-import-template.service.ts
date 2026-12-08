import { Injectable } from '@nestjs/common';
import { Clock } from '../../../common/time/clock';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import {
  columnHelpRows,
  fileLimitsNote,
  HEADER_NOTES,
  helpSheet,
  TEMPLATE_SHEETS,
  templateHeader,
} from '../../imports/template/import-template';
import { BasketVersionsRepository } from '../basket-versions.repository';
import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn as C,
} from './basket-import.columns';
import {
  BASKET_COLUMN_HELP,
  BASKET_NOTES,
  BASKET_TEMPLATE_COLUMN_WIDTHS,
  BASKET_TEMPLATE_SHEETS,
  basketExampleRows,
  salesHeaderWithPeriod,
  STORE_PRICE_HEADER_PREFIX,
  STORE_REGULAR_HEADER_PREFIX,
  STORE_SHEET_HEADER,
  STORE_SHEET_WIDTHS,
} from './basket-import-template';

/**
 * Шаблон файла новой версии корзины: лист данных с заголовками парсера (обязательные — со «*»),
 * «Пример» (три строки, период продаж в заголовке объёма), «Магазины Korzinka» (коды для
 * колонок цен магазинов) и «Инструкция» (каждая колонка: обязательность, формат, пример).
 */
@Injectable()
export class BasketImportTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly versions: BasketVersionsRepository,
    private readonly clock: Clock,
  ) {}

  async build(): Promise<Buffer> {
    const now = this.clock.now();
    const headers = BASKET_IMPORT_COLUMNS.map(templateHeader);
    const exampleHeaders = BASKET_IMPORT_COLUMNS.map((column) =>
      column.key === C.SalesVolume
        ? salesHeaderWithPeriod(now)
        : templateHeader(column),
    );
    const stores = await this.versions.activeOurStores();
    return this.writer.write([
      {
        name: BASKET_TEMPLATE_SHEETS.data,
        rows: [headers],
        headerRows: 1,
        columnWidths: BASKET_TEMPLATE_COLUMN_WIDTHS,
      },
      {
        name: TEMPLATE_SHEETS.example,
        rows: [exampleHeaders, ...basketExampleRows(now)],
        headerRows: 1,
        columnWidths: BASKET_TEMPLATE_COLUMN_WIDTHS,
      },
      {
        name: BASKET_TEMPLATE_SHEETS.stores,
        rows: [
          STORE_SHEET_HEADER,
          ...stores.map((store) => [
            store.code,
            store.name,
            `${STORE_PRICE_HEADER_PREFIX} ${store.code}`,
            `${STORE_REGULAR_HEADER_PREFIX} ${store.code}`,
          ]),
        ],
        headerRows: 1,
        columnWidths: STORE_SHEET_WIDTHS,
      },
      helpSheet(columnHelpRows(BASKET_IMPORT_COLUMNS, BASKET_COLUMN_HELP), [
        ...BASKET_NOTES,
        ...HEADER_NOTES,
        fileLimitsNote(),
      ]),
    ]);
  }
}
