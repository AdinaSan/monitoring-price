import { Injectable } from '@nestjs/common';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import {
  columnHelpRows,
  fileLimitsNote,
  HEADER_NOTES,
  helpSheet,
  TEMPLATE_SHEETS,
  templateHeader,
} from '../../imports/template/import-template';
import { HISTORY_COLUMNS } from '../history-import.constants';
import { HistoryWavesRepository } from '../history-waves.repository';
import {
  CHAIN_COLUMN_WIDTH,
  CHAIN_KIND_LABEL,
  CHAIN_PLACEHOLDER,
  CHAINS_SHEET_HEADER,
  CHAINS_SHEET_WIDTHS,
  COMPETITOR_HELP_ROW,
  EXAMPLE_CHAIN_FALLBACK,
  EXAMPLE_CHAINS_COUNT,
  HISTORY_COLUMN_HELP,
  HISTORY_EXAMPLE_ROWS,
  HISTORY_HEADER_ROWS,
  HISTORY_NOTES,
  HISTORY_TEMPLATE_SHEETS,
  historyHeaderRows,
  OUR_COLUMN_WIDTHS,
} from './history-template';

/**
 * Шаблон файла прошлой волны в формате upd.xlsx: лист данных (колонки Korzinka + блок на каждую
 * действующую сеть, «Розн цена» строкой ниже), «Пример», «Сети» и «Инструкция».
 */
@Injectable()
export class HistoryTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly repository: HistoryWavesRepository,
  ) {}

  async build(): Promise<Buffer> {
    const chains = await this.repository.activeChains();
    const names = chains.map((chain) => chain.name);
    const dataChains = names.length > 0 ? names : [CHAIN_PLACEHOLDER];
    const exampleChains = [...names, ...EXAMPLE_CHAIN_FALLBACK].slice(
      0,
      EXAMPLE_CHAINS_COUNT,
    );
    const headers = HISTORY_COLUMNS.map(templateHeader);
    const widths = (count: number) => [
      ...OUR_COLUMN_WIDTHS,
      ...Array.from({ length: count }, () => CHAIN_COLUMN_WIDTH),
    ];
    return this.writer.write([
      {
        name: HISTORY_TEMPLATE_SHEETS.data,
        rows: historyHeaderRows(headers, dataChains),
        headerRows: HISTORY_HEADER_ROWS,
        columnWidths: widths(dataChains.length),
      },
      {
        name: TEMPLATE_SHEETS.example,
        rows: [
          ...historyHeaderRows(headers, exampleChains),
          ...HISTORY_EXAMPLE_ROWS,
        ],
        headerRows: HISTORY_HEADER_ROWS,
        columnWidths: widths(exampleChains.length),
      },
      {
        name: HISTORY_TEMPLATE_SHEETS.chains,
        rows: [
          CHAINS_SHEET_HEADER,
          ...chains.map((chain) => [chain.name, CHAIN_KIND_LABEL[chain.kind]]),
        ],
        headerRows: 1,
        columnWidths: CHAINS_SHEET_WIDTHS,
      },
      helpSheet(
        [
          ...columnHelpRows(HISTORY_COLUMNS, HISTORY_COLUMN_HELP),
          COMPETITOR_HELP_ROW,
        ],
        [...HISTORY_NOTES, ...HEADER_NOTES, fileLimitsNote()],
      ),
    ]);
  }
}
