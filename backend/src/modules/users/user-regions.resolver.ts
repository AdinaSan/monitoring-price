import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { OfficeRole } from '../access/permission.enum';
import { RegionScope } from '../access/region-scope';
import { RegionsService } from '../regions/regions.service';
import { assertRegionsAssigned, normalizeRegionIds } from './user-rules';

/** Итоговые регионы сотрудника по роли: проверка, что они есть и действуют. */
@Injectable()
export class UserRegionsResolver {
  constructor(private readonly regions: RegionsService) {}

  /**
   * 422 `VALIDATION_FAILED` (`region_ids`): регионов нет у роли, которой они нужны, или регион неизвестен.
   * «Все регионы» (`allRegions`, уже нормализованный по роли) — все действующие регионы.
   */
  async resolve(
    role: OfficeRole,
    regionIds: string[],
    allRegions = false,
  ): Promise<string[]> {
    if (allRegions) {
      return (await this.regions.listVisible(RegionScope.all()))
        .map((region) => region.id)
        .sort();
    }
    const normalized = normalizeRegionIds(role, regionIds);
    assertRegionsAssigned(role, normalized);
    const existing = await this.regions.findExisting(normalized);
    if (existing.length !== normalized.length) {
      throw new DomainException(ErrorCode.VALIDATION_FAILED, {
        fields: [
          {
            path: 'region_ids',
            code: 'invalid_value',
            message: 'Unknown or archived region',
          },
        ],
      });
    }
    return normalized;
  }
}
