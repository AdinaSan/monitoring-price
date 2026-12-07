import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RegionScope } from '../access/region-scope';
import { metricValueOf } from '../dashboard/domain/metric-value';
import { storeRef } from '../dashboard/dto/dashboard-common.dto';
import { FormulaField } from '../metrics/formula';
import { MetricsService } from '../metrics/metrics.service';
import { type PiRow, toPiRow } from '../pi/domain/pi-rows';
import { PiSourceRepository } from '../pi/pi-source.repository';
import { PhotoLinks } from '../photos/photo-links';
import { deviationPercent } from '../review/domain/deviation';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import { WaveWeeksService } from '../wave-weeks/wave-weeks.service';
import type {
  CollageStore,
  PhotoCollage,
  PhotoCollageQuery,
} from './dto/photo-collage.dto';
import { PhotoCollageRepository } from './photo-collage.repository';

/** Коды стандартных метрик справочника для мин., медианы и макс. цены (BE-5.17). */
export const COLLAGE_METRICS = {
  min: 'min_price',
  median: 'market_median',
  max: 'max_price',
} as const;

type CollagePhotoRow = Awaited<
  ReturnType<PhotoCollageRepository['photos']>
>[number];

/**
 * Коллаж по SKU (BE-5.12): фото одного SKU по маркетам волны. Мин., медиана и макс. — формулы
 * справочника метрик (BE-5.18) по ценам «как в PI» во всех видимых маркетах волны.
 */
@Injectable()
export class PhotoCollageService {
  constructor(
    private readonly weeks: WaveWeeksService,
    private readonly repository: PhotoCollageRepository,
    private readonly sources: PiSourceRepository,
    private readonly metrics: MetricsService,
    private readonly links: PhotoLinks,
  ) {}

  async collage(
    query: PhotoCollageQuery,
    scope: RegionScope,
  ): Promise<PhotoCollage> {
    const selection = await this.weeks.resolve(
      { waveId: query.wave_id, regionId: query.region_id },
      scope,
    );
    const wave = selection?.waves[0];
    const sku = await this.repository.sku(query.sku_id);
    if (selection === null || wave === undefined || sku === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const rows = await this.repository.rows(
      wave.id,
      sku.id,
      selection.visibility,
    );
    const [photos, priced, metrics] = await Promise.all([
      this.repository.photos(rows.map((row) => row.rowId)),
      this.pricedRows(wave.id, sku.id, selection.visibility),
      this.metrics.active(),
    ]);
    const values = priced.map((row) => row.values);
    const stat = (code: string) => metricValueOf(metrics.get(code), values);
    const median = stat(COLLAGE_METRICS.median);
    const priceByRow = new Map(
      priced.map((row) => [row.sourceRowId, competitorPrice(row)]),
    );
    const photosByRow = groupByRow(photos);
    const items: CollageStore[] = rows.flatMap((row) => {
      const own = photosByRow.get(row.rowId) ?? [];
      const price = priceByRow.get(row.rowId) ?? null;
      return own.length === 0
        ? []
        : [
            {
              store: storeRef(row.store),
              region_id: row.regionId,
              task_id: row.taskId,
              row: {
                row_id: row.rowId,
                status: row.status,
                shelf_price: row.shelfPrice,
                regular_price: row.regularPrice,
                is_promo: row.isPromo,
                competitor_price: price,
                deviation_from_median_percent: deviationPercent(
                  price,
                  median?.value,
                ),
              },
              photos: own.map((photo) => ({
                id: photo.id,
                ...this.links.urls(photo.id),
                taken_at: photo.takenAt?.toISOString() ?? null,
                uploaded_at: photo.uploadedAt.toISOString(),
                operator: {
                  id: photo.operator.id,
                  full_name: photo.operator.fullName,
                },
              })),
            },
          ];
    });
    return {
      sku,
      wave: {
        id: wave.id,
        iso_year: wave.isoYear,
        number: wave.number,
        basket: wave.basket,
        starts_at: wave.startsAt.toISOString(),
        ends_at: wave.endsAt.toISOString(),
        status: wave.status,
      },
      photos: items.reduce((sum, item) => sum + item.photos.length, 0),
      stores: items.length,
      regions: new Set(items.map((item) => item.region_id)).size,
      min_price: stat(COLLAGE_METRICS.min),
      median_price: median,
      max_price: stat(COLLAGE_METRICS.max),
      items,
    };
  }

  /** Строки SKU «как в PI» (по каждому маркету отдельно) в видимых регионах. */
  private async pricedRows(
    waveId: string,
    skuId: string,
    { scope, regionId }: WaveVisibility,
  ): Promise<PiRow[]> {
    const sources = await this.sources.forWave(waveId, undefined, skuId);
    return sources
      .filter(
        (source) =>
          scope.includes(source.regionId) &&
          (regionId === undefined || source.regionId === regionId),
      )
      .map(toPiRow);
  }
}

function competitorPrice(row: PiRow): number | null {
  const price = row.values[FormulaField.CompetitorPrice];
  return typeof price === 'number' ? price : null;
}

function groupByRow(
  photos: readonly CollagePhotoRow[],
): Map<string, CollagePhotoRow[]> {
  const result = new Map<string, CollagePhotoRow[]>();
  for (const photo of photos) {
    const members = result.get(photo.rowId) ?? [];
    members.push(photo);
    result.set(photo.rowId, members);
  }
  return result;
}
