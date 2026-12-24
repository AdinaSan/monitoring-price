import { Test } from '@nestjs/testing';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import { FakeClock } from '../../../common/testing/fake-clock';
import { Clock } from '../../../common/time/clock';
import { AppConfigService } from '../../../config/app-config.service';
import { ENV_DEFAULTS } from '../../../config/env.constants';
import { DRIZZLE } from '../../../database/database.constants';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../../../database/testing/pglite-database';
import { AuditRepository } from '../../audit/audit.repository';
import { AuditService } from '../../audit/audit.service';
import { CompositionActionsService } from '../../basket-composition/composition-actions.service';
import { CompositionRepository } from '../../basket-composition/composition.repository';
import { CompositionService } from '../../basket-composition/composition.service';
import { CompositionWriter } from '../../basket-composition/composition.writer';
import { ParametersRepository } from '../../parameters/parameters.repository';
import { ParametersService } from '../../parameters/parameters.service';
import { BasketOperatorsDistributor } from '../../tasks/basket-operators/basket-operators.distributor';
import { TaskGenerator } from '../../tasks/task-generator';
import { DeadlineProcessor } from '../closing/deadline-processor.service';
import { WaveClosingRepository } from '../closing/wave-closing.repository';
import { WaveClosingService } from '../closing/wave-closing.service';
import { WaveNotifier } from '../closing/wave-notifier';
import { WaveGenerationRepository } from '../generation/wave-generation.repository';
import { WaveGenerator } from '../generation/wave-generator.service';
import { WavePlanner } from '../planning/wave-planner.service';
import { WavePlanningRepository } from '../planning/wave-planning.repository';
import { SchedulerTickService } from '../scheduler/scheduler-tick.service';
import { createWavesFixture, type WavesFixture } from './waves-fixture';

/** PGlite с миграциями тянется дольше стандартных 5 секунд Jest. */
export const ENGINE_TEST_TIMEOUT_MS = 60_000;

export interface WavesEngine {
  database: MigratedTestDatabase;
  fixture: WavesFixture;
  clock: FakeClock;
  planner: WavePlanner;
  generator: WaveGenerator;
  closing: WaveClosingService;
  deadline: DeadlineProcessor;
  tick: SchedulerTickService;
  notifier: WaveNotifier;
  events: DomainEventBus;
  composition: CompositionService;
  compositionActions: CompositionActionsService;
}

/** Движок волн (планировщик, генератор, срок) на PGlite с управляемыми часами — без Redis и HTTP. */
export async function createWavesEngine(now: Date): Promise<WavesEngine> {
  const database = await createMigratedTestDatabase();
  const fixture = await createWavesFixture(database.db);
  const clock = new FakeClock(now);
  const config = { get: () => ENV_DEFAULTS.APP_TZ };
  const moduleRef = await Test.createTestingModule({
    providers: [
      { provide: DRIZZLE, useValue: database.db },
      { provide: Clock, useValue: clock },
      { provide: AppConfigService, useValue: config },
      DomainEventBus,
      AuditRepository,
      AuditService,
      ParametersRepository,
      ParametersService,
      BasketOperatorsDistributor,
      TaskGenerator,
      CompositionRepository,
      CompositionWriter,
      CompositionService,
      CompositionActionsService,
      WavePlanningRepository,
      WavePlanner,
      WaveGenerationRepository,
      WaveGenerator,
      WaveClosingRepository,
      WaveClosingService,
      WaveNotifier,
      DeadlineProcessor,
      SchedulerTickService,
    ],
  }).compile();
  return {
    database,
    fixture,
    clock,
    planner: moduleRef.get(WavePlanner),
    generator: moduleRef.get(WaveGenerator),
    closing: moduleRef.get(WaveClosingService),
    deadline: moduleRef.get(DeadlineProcessor),
    tick: moduleRef.get(SchedulerTickService),
    notifier: moduleRef.get(WaveNotifier),
    events: moduleRef.get(DomainEventBus),
    composition: moduleRef.get(CompositionService),
    compositionActions: moduleRef.get(CompositionActionsService),
  };
}
