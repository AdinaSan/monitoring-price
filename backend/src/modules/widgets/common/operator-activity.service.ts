import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../access/region-scope';
import {
  mergeOperatorActivity,
  type OperatorActivity,
} from '../domain/operator-activity';
import { OperatorActivityRepository } from './operator-activity.repository';
import {
  type WidgetWaveRequest,
  type WidgetWaves,
  waveIdsOf,
  WidgetWavesService,
} from './widget-waves.service';

/** Работа операторов за выбранную волну (BE-7.04): строки, замечания офиса, визиты. */
@Injectable()
export class OperatorActivityService {
  constructor(
    private readonly waves: WidgetWavesService,
    private readonly repository: OperatorActivityRepository,
  ) {}

  async activity(
    request: WidgetWaveRequest,
    scope: RegionScope,
  ): Promise<{ selected: WidgetWaves; activity: OperatorActivity[] }> {
    const selected = await this.waves.resolve(request, scope);
    const waveIds = waveIdsOf(selected);
    if (waveIds.length === 0) return { selected, activity: [] };
    const [rows, events, visits] = await Promise.all([
      this.repository.rows(waveIds, selected.visibility),
      this.repository.events(waveIds, selected.visibility),
      this.repository.visits(waveIds, selected.visibility),
    ]);
    return { selected, activity: mergeOperatorActivity(rows, events, visits) };
  }
}
