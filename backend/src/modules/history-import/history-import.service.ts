import { Injectable } from '@nestjs/common';
import { ImportStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { XlsxReader } from '../../common/xlsx/xlsx.ports';
import { AppConfigService } from '../../config/app-config.service';
import type { RegionScope } from '../access/region-scope';
import { missingColumnIssues } from '../basket-versions/import/basket-file-issues';
import { BasketImportColumn } from '../basket-versions/import/basket-import.columns';
import { parseLocalDate } from '../dashboard/domain/collection-days';
import {
  ImportRowFilter,
  type ImportSessionQuery,
} from '../imports/dto/import-session.dto';
import { readText } from '../imports/cells/cell-parsers';
import { ImportSessionsService } from '../imports/import-sessions.service';
import { IMPORT_FIRST_PAGE } from '../imports/imports.constants';
import { ImportIssueCode } from '../imports/issues/import-issue-code.enum';
import { importIssue } from '../imports/issues/import-issue';
import {
  importFileInvalid,
  type UploadedXlsxFile,
} from '../imports/upload/uploaded-file';
import { compareDates, isoWeekOf } from '../waves/schedule/local-date';
import { localDateOf } from '../waves/schedule/time-zone';
import { matchBlocks } from './domain/competitor-blocks';
import { mapHistoryRows } from './domain/history-row.mapper';
import type {
  HistoryImportForm,
  HistoryImportSession,
} from './dto/history-import.dto';
import { HistoryApplier } from './history-applier';
import { noCompetitors, readHistoryFile } from './history-file.reader';
import { COMPETITOR_PRICE_KEY } from './history-import.constants';
import { HISTORY_IMPORT } from './history-import.kind';
import { HistoryWavesRepository } from './history-waves.repository';

const FIRST_PAGE: ImportSessionQuery = {
  ...IMPORT_FIRST_PAGE,
  filter: ImportRowFilter.All,
};

/**
 * Загрузка прошлой волны из Excel (BE-11.04): файл upd.xlsx + корзина, регион и дата волны →
 * отчёт проверки (сессия загрузки, как у справочника и корзин) → применение без ошибок создаёт
 * закрытую прошлую волну, помеченную как загруженная. Только свои регионы.
 */
@Injectable()
export class HistoryImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly repository: HistoryWavesRepository,
    private readonly sessions: ImportSessionsService,
    private readonly applier: HistoryApplier,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async upload(
    file: UploadedXlsxFile | undefined,
    form: HistoryImportForm,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<HistoryImportSession> {
    scope.assertRegion(form.region_id);
    const [basket, region] = await Promise.all([
      this.repository.basketExists(form.basket_id),
      this.repository.regionExists(form.region_id),
    ]);
    if (!basket || !region) throw new DomainException(ErrorCode.NOT_FOUND);
    const date = parseLocalDate(form.wave_date);
    const today = localDateOf(this.clock.now(), this.config.get('APP_TZ'));
    if (compareDates(date, today) > 0) {
      throw validationFailed([
        fieldError(
          'wave_date',
          'wave_date must not be in the future',
          'too_big',
        ),
      ]);
    }
    const week = isoWeekOf(date);
    const target = {
      basketId: form.basket_id,
      regionId: form.region_id,
      isoYear: week.isoYear,
      number: week.week,
    };
    await this.applier.assertWeekFree(target);
    const sheet = await readHistoryFile(this.reader, file);
    const { matched, unknown } = matchBlocks(
      sheet.blocks,
      await this.repository.chains(),
    );
    if (matched.length === 0) throw importFileInvalid(noCompetitors());
    const codes = sheet.table.rows.flatMap((row) => {
      const code = readText(row.cells.get(BasketImportColumn.SapCode) ?? null);
      return code.ok && code.value !== null ? [code.value] : [];
    });
    const rows = mapHistoryRows(
      sheet.table,
      matched,
      await this.repository.skuIds(codes),
    );
    const id = await this.sessions.create(
      HISTORY_IMPORT,
      {
        table: sheet.table,
        fileName: sheet.upload.originalname,
        fileSize: sheet.upload.size,
        fileIssues: [
          ...missingColumnIssues(sheet.table),
          ...unknown.map((block) =>
            importIssue(
              ImportIssueCode.CompetitorNotFound,
              { column: COMPETITOR_PRICE_KEY, header: block.name },
              { name: block.name, letter: block.letter },
            ),
          ),
        ],
        details: {
          basket_id: form.basket_id,
          region_id: form.region_id,
          wave_date: form.wave_date,
          iso_year: target.isoYear,
          number: target.number,
          competitors: matched.map((block) => ({
            chain_id: block.chainId,
            name: block.name,
            letter: block.letter,
          })),
          unknown_competitors: unknown.map((block) => ({ ...block })),
        },
      },
      rows,
      actor,
    );
    return this.get(id, FIRST_PAGE, scope);
  }

  async get(
    id: string,
    query: ImportSessionQuery,
    scope: RegionScope,
  ): Promise<HistoryImportSession> {
    const view = await this.sessions.load(HISTORY_IMPORT, id);
    scope.assertRegion(view.details.region_id);
    const base = await this.sessions.present(HISTORY_IMPORT, view, query);
    return { ...base, ...view.details, result: view.result };
  }

  async apply(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<HistoryImportSession> {
    const view = await this.sessions.load(HISTORY_IMPORT, id);
    scope.assertRegion(view.details.region_id);
    if (view.status !== ImportStatus.Applied) {
      this.sessions.assertApplicable(view);
      await this.applier.apply(view, actor);
    }
    return this.get(id, FIRST_PAGE, scope);
  }

  async discard(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<void> {
    const view = await this.sessions.load(HISTORY_IMPORT, id);
    scope.assertRegion(view.details.region_id);
    await this.sessions.discard(HISTORY_IMPORT, id, actor);
  }
}
