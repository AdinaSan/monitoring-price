import { Injectable, Logger } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { CompositionService } from '../../basket-composition/composition.service';
import { TaskGenerator } from '../../tasks/task-generator';
import { WaveNotifier } from '../closing/wave-notifier';
import { formatLocalDate } from '../schedule/local-date';
import type { WaveWindow } from '../schedule/wave-window';
import { WaveGenerationRepository } from './wave-generation.repository';

/** Кто запустил генерацию. */
export enum GenerationTrigger {
  Schedule = 'schedule',
  Manual = 'manual',
}

export interface GenerateWaveCommand {
  basketId: string;
  window: WaveWindow;
  trigger: GenerationTrigger;
  /** null — система (планировщик). */
  actor: ActorContext | null;
}

/** Повтор ручного запуска в этом окне возвращает уже созданный сбор, а не создаёт второй. */
export const MANUAL_REPEAT_WINDOW_MS = 10_000;

export interface GeneratedWave {
  waveId: string;
  /** false — такой сбор уже был, ничего не создано (повтор безопасен). */
  created: boolean;
  competitors: number;
  tasks: number;
  rows: number;
}

/**
 * Генератор волны (BE-2.07, BE-2.08, BE-2.09). Одна транзакция:
 * пересборка состава по набору или списку → волна (ссылка на активную версию — так фиксируются веса SKU) → конкуренты корзины
 * в `wave_competitors` → задания по привязанным маркетам с постоянными операторами →
 * строки по составу версии → аудит. Последующие правки корзины волну не меняют (правило 5).
 *
 * Идемпотентность — по уникальному ключу (корзина, момент старта): `ON CONFLICT DO NOTHING`
 * плюс блокировка строки корзины. Повтор и гонка двух тиков возвращают существующую волну
 * с `created = false`; ручной запуск, повторённый за `MANUAL_REPEAT_WINDOW_MS`, — тоже.
 * Несколько сборов корзины в одну неделю и одновременно — норма (Q-61). Волна без единого задания не создаётся (откат, BASKET_NOTHING_TO_COLLECT).
 * После коммита новой волны — событие `tasks.assigned` на каждого назначенного оператора.
 */
@Injectable()
export class WaveGenerator {
  private readonly logger = new Logger(WaveGenerator.name);

  constructor(
    private readonly repository: WaveGenerationRepository,
    private readonly taskGenerator: TaskGenerator,
    private readonly audit: AuditService,
    private readonly notifier: WaveNotifier,
    private readonly composition: CompositionService,
    private readonly clock: Clock,
  ) {}

  async generate(command: GenerateWaveCommand): Promise<GeneratedWave> {
    const result = await this.repository.transaction(async (tx) => {
      const basket = await this.repository.lockBasket(tx, command.basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archived) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      const frozenAt = this.clock.now();
      const repeated =
        command.trigger === GenerationTrigger.Manual
          ? await this.repository.findStartedSince(
              tx,
              basket.id,
              new Date(frozenAt.getTime() - MANUAL_REPEAT_WINDOW_MS),
            )
          : undefined;
      if (repeated !== undefined) {
        return {
          waveId: repeated,
          created: false,
          competitors: 0,
          tasks: 0,
          rows: 0,
        };
      }
      // Состав по набору или списку пересобирается из справочника прямо перед сбором (Q-61).
      const rebuilt = await this.composition.refresh(
        tx,
        basket.id,
        command.actor,
      );
      const versionId =
        rebuilt === null ? basket.activeVersionId : rebuilt.versionId;
      if (versionId === null) {
        throw new DomainException(ErrorCode.BASKET_NO_ACTIVE_VERSION);
      }
      const waveId = await this.repository.insertWave(tx, {
        basketId: basket.id,
        versionId,
        window: command.window,
        frozenAt,
      });
      if (waveId === undefined) {
        const existing = await this.repository.findWaveId(
          tx,
          basket.id,
          command.window,
        );
        if (existing === undefined) {
          throw new Error('Wave conflict without an existing wave');
        }
        return {
          waveId: existing,
          created: false,
          competitors: 0,
          tasks: 0,
          rows: 0,
        };
      }
      const competitors = await this.repository.freezeCompetitors(
        tx,
        waveId,
        basket.id,
        frozenAt,
      );
      const tasks = await this.taskGenerator.createTasks(tx, {
        id: waveId,
        basketId: basket.id,
      });
      if (tasks === 0) {
        throw new DomainException(ErrorCode.BASKET_NOTHING_TO_COLLECT, {
          basket_code: basket.code,
          competitors,
        });
      }
      const rows = await this.taskGenerator.createRows(tx, {
        id: waveId,
        basketVersionId: versionId,
      });
      await this.audit.record(
        {
          actor: command.actor,
          entity: AuditEntity.Waves,
          entityId: waveId,
          action: AuditAction.Generate,
          diff: {
            basket_id: basket.id,
            basket_version_id: versionId,
            iso_year: command.window.isoYear,
            number: command.window.week,
            start_date: formatLocalDate(command.window.startDate),
            starts_at: command.window.startsAt.toISOString(),
            ends_at: command.window.endsAt.toISOString(),
            trigger: command.trigger,
            competitors,
            tasks,
            rows,
          },
        },
        tx,
      );
      return { waveId, created: true, competitors, tasks, rows };
    });
    if (result.created) {
      // После коммита: «Новое задание» операторам (outbox бота) — событие `tasks.assigned`.
      await this.notifier.waveGenerated(result.waveId, this.clock.now());
      this.logger.log(
        `Wave ${command.window.isoYear}-W${command.window.week} created (${command.trigger}): ${result.tasks} tasks, ${result.rows} rows`,
      );
    }
    return result;
  }
}
