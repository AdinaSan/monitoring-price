import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { AdminPrincipal } from '../access/admin-principal';
import { ParametersService } from '../parameters/parameters.service';
import type {
  ExportPreviewDto,
  ExportPreviewQuery,
} from './dto/export-preview.dto';
import { ExportDataRepository } from './export-data.repository';
import { ExportReadinessRepository } from './export-readiness.repository';

/** Почему выгружать нечего (`details.reason` ошибки `EXPORT_NOTHING_TO_EXPORT`). */
export enum ExportEmptyReason {
  /** «Только утверждённые», а утверждённых маркетов в этих регионах нет. */
  NoApprovedMarkets = 'no_approved_markets',
  /** Черновик, а операторы ещё не отметили ни одного товара. */
  NoCollectedPrices = 'no_collected_prices',
}

/** Что попадёт в выгрузку и есть ли что выгружать: пустой файл не создаётся. */
@Injectable()
export class ExportReadinessService {
  constructor(
    private readonly data: ExportDataRepository,
    private readonly readiness: ExportReadinessRepository,
    private readonly parameters: ParametersService,
  ) {}

  /** Регионы выгрузки: выбранные (чужой — 403) или все свои; `null` — все регионы. */
  regionsOf(
    requested: readonly string[] | undefined,
    admin: AdminPrincipal,
  ): string[] | null {
    for (const regionId of requested ?? [])
      admin.regionScope.assertRegion(regionId);
    if (requested !== undefined) return [...requested];
    return admin.regionScope.allRegions
      ? null
      : [...admin.regionScope.assignedRegionIds];
  }

  async preview(
    query: ExportPreviewQuery,
    admin: AdminPrincipal,
  ): Promise<ExportPreviewDto> {
    const regionIds = this.regionsOf(
      query.region_id === undefined ? undefined : [query.region_id],
      admin,
    );
    if ((await this.data.wave(query.wave_id)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const [markets, ttlDays] = await Promise.all([
      this.readiness.markets(query.wave_id, regionIds),
      this.parameters.getInteger(SystemParameterKey.ExportTemporaryLinkTtlDays),
    ]);
    return {
      markets_total: markets.total,
      markets_approved: markets.approved,
      markets_with_prices: markets.withPrices,
      temporary_link_ttl_days: ttlDays,
    };
  }

  /** 409 `EXPORT_NOTHING_TO_EXPORT`, если файл получился бы пустым. */
  async assertNotEmpty(
    waveId: string,
    regionIds: readonly string[] | null,
    isDraft: boolean,
  ): Promise<void> {
    const markets = await this.readiness.markets(waveId, regionIds);
    if ((isDraft ? markets.withPrices : markets.approved) > 0) return;
    throw new DomainException(ErrorCode.EXPORT_NOTHING_TO_EXPORT, {
      reason: isDraft
        ? ExportEmptyReason.NoCollectedPrices
        : ExportEmptyReason.NoApprovedMarkets,
    });
  }
}
