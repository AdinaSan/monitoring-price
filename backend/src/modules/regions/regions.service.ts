import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RegionScope } from '../access/region-scope';
import type { Region } from './dto/region.dto';
import { type RegionRow, RegionsRepository } from './regions.repository';

export function toRegion(row: RegionRow): Region {
  return {
    id: row.id,
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
  };
}

@Injectable()
export class RegionsService {
  constructor(private readonly repository: RegionsRepository) {}

  async listVisible(scope: RegionScope): Promise<Region[]> {
    return (await this.repository.findVisible(scope)).map(toRegion);
  }

  /** Регион по id: 404 — нет или в архиве, 403 — вне зоны видимости. */
  async getVisible(id: string, scope: RegionScope): Promise<Region> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    scope.assertRegion(row.id);
    return toRegion(row);
  }

  /** Действующие регионы из списка (для проверки назначений). */
  async findExisting(ids: readonly string[]): Promise<Region[]> {
    return (await this.repository.findByIds(ids)).map(toRegion);
  }
}
