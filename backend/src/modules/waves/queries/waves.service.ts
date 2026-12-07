import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  FOREIGN_REGION_REASON,
  type RegionScope,
} from '../../access/region-scope';
import type { Wave, WaveDetail } from '../dto/wave.dto';
import type {
  ListWaveTasksQuery,
  ListWavesQuery,
  WaveTask,
} from '../dto/wave-task.dto';
import { WaveTasksQueryRepository } from './wave-tasks-query.repository';
import { toStatusCounts, toWave, toWaveTask } from './waves.mapper';
import {
  WavesQueryRepository,
  type WaveRecord,
} from './waves-query.repository';

/**
 * Волны в админке — чтение (S2/S3): список, карточка со счётчиками статусов маркетов,
 * задания. Менеджер и утверждающий видят волны, где есть задания их регионов, и счётчики
 * только по своим регионам; суперадмин — всё.
 */
@Injectable()
export class WavesService {
  constructor(
    private readonly waves: WavesQueryRepository,
    private readonly tasks: WaveTasksQueryRepository,
  ) {}

  async list(
    query: ListWavesQuery,
    scope: RegionScope,
  ): Promise<Paginated<Wave>> {
    const { rows, total } = await this.waves.list({
      basketId: query.basket_id,
      isoYear: query.iso_year,
      number: query.number,
      status: query.status,
      regionId: query.region_id,
      scope,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    const counts = await this.waves.statusCounts(
      rows.map((row) => row.wave.id),
      scope,
      query.region_id,
    );
    return {
      items: rows.map((row) =>
        toWave(row, toStatusCounts(counts.get(row.wave.id))),
      ),
      meta: toPaginationMeta(query, total),
    };
  }

  async get(id: string, scope: RegionScope): Promise<WaveDetail> {
    const record = await this.requireVisible(id, scope);
    const [counts, competitors] = await Promise.all([
      this.waves.statusCounts([id], scope),
      this.waves.competitors(id),
    ]);
    return {
      ...toWave(record, toStatusCounts(counts.get(id))),
      competitors: competitors.map((chain) => ({
        chain_id: chain.chainId,
        name: chain.name,
        kind: chain.kind,
      })),
    };
  }

  async tasksOf(
    id: string,
    query: ListWaveTasksQuery,
    scope: RegionScope,
  ): Promise<Paginated<WaveTask>> {
    await this.requireVisible(id, scope);
    const { rows, total } = await this.tasks.list({
      waveId: id,
      status: query.status,
      regionId: query.region_id,
      operatorId: query.operator_id,
      unassigned: query.unassigned,
      unapproved: query.unapproved,
      scope,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    const rowCounts = await this.tasks.rowCounts(
      rows.map((row) => row.task.id),
    );
    return {
      items: rows.map((row) => toWaveTask(row, rowCounts.get(row.task.id))),
      meta: toPaginationMeta(query, total),
    };
  }

  /** 404 — волны нет; 403 — у волны нет заданий в регионах пользователя. */
  async requireVisible(id: string, scope: RegionScope): Promise<WaveRecord> {
    const record = await this.waves.find(id);
    if (record === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (!(await this.waves.isVisible(id, scope))) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: FOREIGN_REGION_REASON,
      });
    }
    return record;
  }

  /** 403, если досрочное закрытие задело бы задания чужих регионов. */
  async assertCoversWholeWave(id: string, scope: RegionScope): Promise<void> {
    await this.requireVisible(id, scope);
    if (await this.waves.hasTasksOutside(id, scope)) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: FOREIGN_REGION_REASON,
      });
    }
  }
}
