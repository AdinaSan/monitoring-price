import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type { HistoryWaveDto, HistoryWaveQuery } from './dto/history-wave.dto';
import {
  type HistoryWaveRecord,
  HistoryWavesRepository,
} from './history-waves.repository';

/** Список и удаление загруженных прошлых волн (BE-11.04). */
@Injectable()
export class HistoryWavesService {
  constructor(
    private readonly repository: HistoryWavesRepository,
    private readonly audit: AuditService,
  ) {}

  async list(
    query: HistoryWaveQuery,
    scope: RegionScope,
  ): Promise<HistoryWaveDto[]> {
    if (query.region_id !== undefined) scope.assertRegion(query.region_id);
    const rows = await this.repository.list(
      { basketId: query.basket_id, regionId: query.region_id },
      scope,
    );
    return rows.map(toDto);
  }

  async delete(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<void> {
    const wave = await this.repository.find(id);
    if (wave === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    scope.assertRegion(wave.regionId);
    await this.repository.transaction(async (tx) => {
      await this.repository.delete(id, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.HistoryWaves,
          entityId: id,
          action: AuditAction.Delete,
          diff: toDto(wave),
        },
        tx,
      );
    });
  }
}

function toDto(row: HistoryWaveRecord): HistoryWaveDto {
  return {
    id: row.id,
    basket_id: row.basketId,
    region_id: row.regionId,
    iso_year: row.isoYear,
    number: row.number,
    starts_at: row.startsAt.toISOString(),
    file_name: row.fileName,
    created_at: row.createdAt.toISOString(),
  };
}
