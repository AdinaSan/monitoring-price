import { Injectable } from '@nestjs/common';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import type { RegionScope } from '../../access/region-scope';
import {
  columnHelpRows,
  fileLimitsNote,
  HEADER_NOTES,
  helpSheet,
  TEMPLATE_SHEETS,
  templateHeader,
} from '../../imports/template/import-template';
import { COMPETITOR_IMPORT_COLUMNS } from '../competitors-import.columns';
import { CompetitorsImportRepository } from '../competitors-import.repository';
import {
  CITIES_HEADER,
  CITIES_WIDTHS,
  COMPETITORS_COLUMN_HELP,
  COMPETITORS_COLUMN_WIDTHS,
  COMPETITORS_EXAMPLE_ROWS,
  COMPETITORS_NOTES,
  COMPETITORS_TEMPLATE_SHEETS as SHEETS,
  OUR_STORES_HEADER,
  OUR_STORES_WIDTHS,
} from './competitors-template';

/** Шаблон файла конкурентов: лист данных, пример, справочники городов и наших магазинов, инструкция. */
@Injectable()
export class CompetitorsTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly repository: CompetitorsImportRepository,
  ) {}

  async build(scope: RegionScope): Promise<Buffer> {
    const headers = COMPETITOR_IMPORT_COLUMNS.map(templateHeader);
    const cities = await this.repository.activeCities(scope);
    const ourStores = await this.repository.activeOurStores(scope);
    return this.writer.write([
      {
        name: SHEETS.data,
        rows: [headers],
        headerRows: 1,
        columnWidths: COMPETITORS_COLUMN_WIDTHS,
      },
      {
        name: TEMPLATE_SHEETS.example,
        rows: [headers, ...COMPETITORS_EXAMPLE_ROWS],
        headerRows: 1,
        columnWidths: COMPETITORS_COLUMN_WIDTHS,
      },
      {
        name: SHEETS.cities,
        rows: [
          CITIES_HEADER,
          ...cities.map((city) => [city.nameRu, city.regionName]),
        ],
        headerRows: 1,
        columnWidths: CITIES_WIDTHS,
      },
      {
        name: SHEETS.ourStores,
        rows: [
          OUR_STORES_HEADER,
          ...ourStores.map((store) => [
            store.code,
            store.name,
            store.regionName,
          ]),
        ],
        headerRows: 1,
        columnWidths: OUR_STORES_WIDTHS,
      },
      helpSheet(
        columnHelpRows(COMPETITOR_IMPORT_COLUMNS, COMPETITORS_COLUMN_HELP),
        [...COMPETITORS_NOTES, ...HEADER_NOTES, fileLimitsNote()],
      ),
    ]);
  }
}
