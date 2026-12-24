import { Injectable } from '@nestjs/common';
import { BasketFrequency } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { RegionScope } from '../access/region-scope';
import { COLLECTION_DAYS_PARAMETER } from '../baskets/baskets.constants';
import { ParametersService } from '../parameters/parameters.service';
import { WaveClosingService } from './closing/wave-closing.service';
import { collectionDaysUntil } from './dates/wave-dates';
import { WaveDatesService } from './dates/wave-dates.service';
import type { WaveDetail } from './dto/wave.dto';
import type {
  CloseWaveResult,
  GenerateWaveRequest,
  GenerateWaveResult,
  NextWavePreview,
} from './dto/wave-actions.dto';
import {
  GenerationTrigger,
  WaveGenerator,
} from './generation/wave-generator.service';
import {
  type BasketPreview,
  WavePlanner,
} from './planning/wave-planner.service';
import { WavesService } from './queries/waves.service';
import { formatLocalDate } from './schedule/local-date';
import { localDateOf } from './schedule/time-zone';
import { manualWindow } from './schedule/wave-window';

function toNextWavePreview({
  row,
  blockers,
  preview,
}: BasketPreview): NextWavePreview {
  const window = preview?.window ?? null;
  return {
    basket_id: row.basketId,
    frequency: row.schedule?.frequency ?? null,
    blockers,
    due_now: preview?.dueNow ?? false,
    iso_year: window?.isoYear ?? null,
    number: window?.week ?? null,
    start_date: window === null ? null : formatLocalDate(window.startDate),
    starts_at: window?.startsAt.toISOString() ?? null,
    ends_at: window?.endsAt.toISOString() ?? null,
    collection_days: row.schedule?.collectionDays ?? null,
  };
}

/**
 * Действия с волнами из админки: превью следующей волны корзины (BE-2.06), ручное
 * «создать сейчас» (BE-2.07) и досрочное закрытие менеджером (BE-2.14).
 */
@Injectable()
export class WaveActionsService {
  constructor(
    private readonly planner: WavePlanner,
    private readonly generator: WaveGenerator,
    private readonly closing: WaveClosingService,
    private readonly dates: WaveDatesService,
    private readonly waves: WavesService,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async nextWave(basketId: string): Promise<NextWavePreview> {
    const found = await this.planner.preview(basketId, this.clock.now());
    if (found === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return toNextWavePreview(found);
  }

  /** Превью следующих волн нескольких корзин (все, если список не задан) — для списка корзин одним запросом. */
  async nextWaves(basketIds?: readonly string[]): Promise<NextWavePreview[]> {
    const found = await this.planner.previewMany(this.clock.now(), basketIds);
    return found.map(toNextWavePreview);
  }

  /**
   * Сбор «сейчас» вне расписания: старт — текущий момент, срок — `end_date` запроса либо из расписания
   * (нет расписания — параметр для недельной частоты). Каждый вызов — новый сбор; повтор за 10 секунд
   * возвращает уже созданный.
   */
  async generateNow(
    basketId: string,
    request: GenerateWaveRequest,
    actor: ActorContext,
  ): Promise<GenerateWaveResult> {
    const now = this.clock.now();
    const timeZone = this.config.get('APP_TZ');
    const found = await this.planner.preview(basketId, now);
    if (found === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const today = localDateOf(now, timeZone);
    const collectionDays =
      request.end_date === undefined
        ? (found.row.schedule?.collectionDays ??
          (await this.parameters.getInteger(
            COLLECTION_DAYS_PARAMETER[BasketFrequency.Week],
          )))
        : collectionDaysUntil(request.end_date, today, today);
    const result = await this.generator.generate({
      basketId,
      window: manualWindow(now, collectionDays, timeZone),
      trigger: GenerationTrigger.Manual,
      actor,
    });
    return {
      created: result.created,
      wave: await this.waves.get(result.waveId, RegionScope.all()),
    };
  }

  /** Перенос срока идущей волны; как и закрытие — только если вся волна в регионах сотрудника. */
  async changeEnd(
    waveId: string,
    endDate: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<WaveDetail> {
    await this.waves.assertCoversWholeWave(waveId, scope);
    await this.dates.changeEnd(waveId, endDate, actor);
    return this.waves.get(waveId, scope);
  }

  async close(
    waveId: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<CloseWaveResult> {
    await this.waves.assertCoversWholeWave(waveId, scope);
    const closed = await this.closing.closeManually(waveId, actor);
    return {
      not_collected: closed.notCollected,
      auto_finished: closed.autoFinished,
      wave: await this.waves.get(waveId, scope),
    };
  }
}
