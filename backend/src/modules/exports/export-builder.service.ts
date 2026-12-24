import { Injectable } from '@nestjs/common';
import { MetricLevel, SystemParameterKey } from '../../common/enums';
import { compileFormula } from '../metrics/formula';
import { type ActiveMetric, MetricsService } from '../metrics/metrics.service';
import { ParametersService } from '../parameters/parameters.service';
import { PhotosRepository } from '../photos/photos.repository';
import type { PiSourceRow } from '../pi/domain/pi-source-row';
import { isOfficial, PiSourceRepository } from '../pi/pi-source.repository';
import { assembleExport } from './domain/assemble';
import type { DetailNote } from './domain/details';
import { buildDetailsSheet, buildSummarySheet } from './domain/extra-sheets';
import { AppConfigService } from '../../config/app-config.service';
import { formatLocalDate } from '../waves/schedule/local-date';
import { localDateOf } from '../waves/schedule/time-zone';
import { buildMainSheet } from './domain/main-sheet';
import { ExportParamsSchema } from './dto/export.dto';
import {
  ExportDataRepository,
  type RowNoteRecord,
} from './export-data.repository';
import type { ExportJobRecord } from './export-jobs.repository';
import { ExportReadinessService } from './export-readiness.service';
import { ExportPhotoLinksService } from './photo-links/export-photo-links.service';
import { WorkbookWriter } from './xlsx/workbook-writer';

/** Средняя разница от цены конкурента (Q-45, параметр `first_price_diff_from_competitor`). */
const DIFF_FROM_COMPETITOR: Readonly<Record<string, string>> = {
  avg_diff:
    'AVERAGE(our_price / competitor_price - 1, AND(found, our_price <> competitor_price))',
  avg_diff_cheaper:
    'AVERAGE(our_price / competitor_price - 1, AND(found, our_price < competitor_price))',
  avg_diff_pricier:
    'AVERAGE(our_price / competitor_price - 1, AND(found, our_price > competitor_price))',
};
const PI = 'pi';
const NOTE_SEPARATOR = '. ';
const RANGE_DASH = '–';

export interface BuiltExport {
  fileName: string;
  file: Buffer;
}

/** Собирает xlsx выгрузки (BE-5.10): строки сбора волны → данные листов → книга. */
@Injectable()
export class ExportBuilder {
  constructor(
    private readonly data: ExportDataRepository,
    private readonly sources: PiSourceRepository,
    private readonly metrics: MetricsService,
    private readonly parameters: ParametersService,
    private readonly photos: PhotosRepository,
    private readonly links: ExportPhotoLinksService,
    private readonly writer: WorkbookWriter,
    private readonly config: AppConfigService,
    private readonly readiness: ExportReadinessService,
  ) {}

  async build(job: ExportJobRecord): Promise<BuiltExport> {
    const params = ExportParamsSchema.parse(job.params);
    const wave = await this.data.wave(params.wave_id);
    if (wave === undefined) throw new Error(`Wave ${params.wave_id} not found`);
    // Пока выгрузка ждала в очереди, маркет могли вернуть в доработку: пустой файл не собираем.
    await this.readiness.assertNotEmpty(
      wave.id,
      params.region_ids,
      job.isDraft,
    );
    const regions =
      params.region_ids === null ? null : new Set(params.region_ids);
    const sources = (await this.sources.forWave(wave.id)).filter(
      (row) =>
        (regions === null || regions.has(row.regionId)) &&
        (job.isDraft || isOfficial(row)),
    );
    const [skus, notes, active, fromCompetitor] = await Promise.all([
      this.data.basketSkus(wave.versionId),
      this.data.rowNotes(wave.id),
      this.metrics.active(),
      this.parameters.getBoolean(
        SystemParameterKey.FirstPriceDiffFromCompetitor,
      ),
    ]);
    const metric = (code: string) => {
      const found = active.get(code);
      if (found === undefined)
        throw new Error(`Standard metric ${code} is missing`);
      return found;
    };
    const summaryMetrics = [...active.values()]
      .filter(
        ({ metric: item }) =>
          item.level === MetricLevel.Competitor && item.code !== PI,
      )
      .map((item) => (fromCompetitor ? diffFromCompetitor(item) : item));
    const photoUrls = await this.photoUrls(job, sources);
    const data = assembleExport({
      title: wave.basketCode,
      isDraft: job.isDraft,
      includePurchase: params.include_purchase,
      skus,
      sources,
      notes: new Map(notes.map((note) => [note.rowId, noteText(note)])),
      photoUrls,
      chainNames: await this.data.chainNames([
        ...new Set(sources.map((row) => row.chainId)),
      ]),
      regionNames: await this.data.regionNames([
        ...new Set(sources.map((row) => row.regionId)),
      ]),
      metrics: {
        pi: metric(PI),
        median: metric('market_median'),
        min: metric('min_price'),
        max: metric('max_price'),
      },
      summaryMetrics,
      detailNotes: new Map(notes.map((note) => [note.rowId, detailNote(note)])),
    });
    const sheets = [
      buildMainSheet(data),
      ...(params.include_details ? [buildDetailsSheet(data)] : []),
      ...(params.include_summary ? [buildSummarySheet(data)] : []),
    ];
    // Сбор в имени файла — корзина и день старта; неделя — для отчётов (Q-61). Два сбора одной
    // недели дают разные имена.
    const week = String(wave.number).padStart(2, '0');
    const startDate = formatLocalDate(
      localDateOf(wave.startsAt, this.config.get('APP_TZ')),
    );
    return {
      fileName: `${wave.basketCode}_${startDate}_W${week}${job.isDraft ? '_draft' : ''}.xlsx`,
      file: await this.writer.write(sheets),
    };
  }

  private async photoUrls(
    job: ExportJobRecord,
    sources: readonly PiSourceRow[],
  ): Promise<Map<string, string[]>> {
    const byRow = await this.photos.forRows(sources.map((row) => row.rowId));
    const photoIds = [...new Set([...byRow.values()].flat())];
    const urls = await this.links.urls(job.id, job.photoLinkMode, photoIds);
    return new Map(
      [...byRow].map(([rowId, ids]) => [
        rowId,
        ids.flatMap((id) => urls.get(id) ?? []),
      ]),
    );
  }
}

/** Стандартная формула средней разницы — с базой «цена конкурента»; изменённую офисом не трогаем. */
function diffFromCompetitor(item: ActiveMetric): ActiveMetric {
  const formula = DIFF_FROM_COMPETITOR[item.metric.code];
  if (formula === undefined || item.metric.is_customized) return item;
  return {
    metric: { ...item.metric, formula },
    formula: compileFormula(formula),
  };
}

/** Комментарий основного листа: промо, аналог, комментарий оператора. */
function noteText(note: RowNoteRecord): string | null {
  const parts = [
    note.promoName === null
      ? null
      : `Акция: ${note.promoName}${note.promoUntil ? ` до ${note.promoUntil}` : ''}`,
    note.analogBrand === null && note.analogDescription === null
      ? null
      : `Аналог: ${[note.analogBrand, note.analogDescription].filter(Boolean).join(' ')}`,
    note.comment,
  ].filter((part): part is string => part !== null && part !== '');
  return parts.length === 0 ? null : parts.join(NOTE_SEPARATOR);
}

function detailNote(note: RowNoteRecord): DetailNote {
  return {
    store: note.storeName,
    promo: note.promoName,
    promoUntil: note.promoUntil,
    analog:
      note.analogBrand === null && note.analogDescription === null
        ? null
        : [note.analogBrand, note.analogDescription].filter(Boolean).join(' '),
    bazaarRange:
      note.bazaarMin === null || note.bazaarMax === null
        ? null
        : `${String(note.bazaarMin)}${RANGE_DASH}${String(note.bazaarMax)}`,
    comment: note.comment,
  };
}
