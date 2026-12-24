import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import {
  dueWindow,
  type PlanningInput,
  previewWindow,
  type SchedulePreview,
  type WaveWindow,
} from '../schedule/wave-window';
import { parseLocalDate } from '../schedule/local-date';
import {
  type BasketPlanningRow,
  WavePlanningRepository,
} from './wave-planning.repository';

/** Волна, которую пора создать. */
export interface DueWave {
  basketId: string;
  code: string;
  window: WaveWindow;
}

/** Почему корзина не создаёт волн (превью «следующая волна»). */
export enum WaveBlocker {
  BasketArchived = 'basket_archived',
  ScheduleMissing = 'schedule_missing',
  ScheduleInactive = 'schedule_inactive',
  NoActiveVersion = 'no_active_version',
  /** Разовая волна уже создана или её даты прошли: нужны новые даты. */
  ScheduleFinished = 'schedule_finished',
  /** Ни один маркет не даст задания: маркетов нет или их сетей нет в конкурентах корзины. */
  NothingToCollect = 'nothing_to_collect',
}

export interface BasketPreview {
  row: BasketPlanningRow;
  blockers: WaveBlocker[];
  /** null — расписания нет или волн по нему больше не будет. */
  preview: SchedulePreview | null;
}

function blockersOf(row: BasketPlanningRow): WaveBlocker[] {
  const blockers: WaveBlocker[] = [];
  if (row.archived) {
    blockers.push(WaveBlocker.BasketArchived);
  }
  if (row.schedule === null) {
    blockers.push(WaveBlocker.ScheduleMissing);
  } else if (!row.schedule.isActive) {
    blockers.push(WaveBlocker.ScheduleInactive);
  }
  if (row.activeVersionId === null) {
    blockers.push(WaveBlocker.NoActiveVersion);
  }
  return blockers;
}

function planningInputOf(row: BasketPlanningRow): PlanningInput | null {
  if (row.schedule === null) {
    return null;
  }
  return {
    rule: {
      frequency: row.schedule.frequency,
      startWeekday: row.schedule.startWeekday,
      startDate:
        row.schedule.startDate === null
          ? null
          : parseLocalDate(row.schedule.startDate),
    },
    collectionDays: row.schedule.collectionDays,
    lastWave: row.lastWave,
  };
}

/**
 * Планировщик волн (BE-2.07): какие волны пора создать в момент `now` по расписаниям корзин
 * в `APP_TZ`. Только чтение — создаёт волны WaveGenerator. Корзина участвует, если она не
 * в архиве, расписание включено и есть активная версия (из неё берутся веса SKU).
 */
@Injectable()
export class WavePlanner {
  constructor(
    private readonly repository: WavePlanningRepository,
    private readonly config: AppConfigService,
  ) {}

  async due(now: Date): Promise<DueWave[]> {
    const timeZone = this.config.get('APP_TZ');
    const rows = await this.repository.candidates();
    return rows.flatMap((row) => {
      const input = planningInputOf(row);
      // Корзина по набору или списку без версии всё равно планируется: генератор соберёт
      // версию из справочника (или пропустит сбор, если в наборе пусто).
      const blockers = blockersOf(row).filter(
        (blocker) =>
          !(row.fromDirectory && blocker === WaveBlocker.NoActiveVersion),
      );
      if (input === null || blockers.length > 0) {
        return [];
      }
      const window = dueWindow(input, now, timeZone);
      return window === null
        ? []
        : [{ basketId: row.basketId, code: row.code, window }];
    });
  }

  /** Превью ближайшей волны корзины; undefined — корзины нет. */
  async preview(
    basketId: string,
    now: Date,
  ): Promise<BasketPreview | undefined> {
    const [found] = await this.previewMany(now, [basketId]);
    return found;
  }

  /** Превью ближайших волн сразу нескольких корзин (все, если `basketIds` не задан) — без запроса на каждую. */
  async previewMany(
    now: Date,
    basketIds?: readonly string[],
  ): Promise<BasketPreview[]> {
    const timeZone = this.config.get('APP_TZ');
    const rows = await this.repository.candidates(basketIds);
    return rows.map((row) => {
      const input = planningInputOf(row);
      const preview =
        input === null ? null : previewWindow(input, now, timeZone);
      const finished = input !== null && preview === null;
      return {
        row,
        blockers: [
          ...blockersOf(row),
          ...(finished ? [WaveBlocker.ScheduleFinished] : []),
          ...(row.collectableStores === 0
            ? [WaveBlocker.NothingToCollect]
            : []),
        ],
        preview,
      };
    });
  }
}
