import { Module } from '@nestjs/common';
import { BasketCompositionModule } from '../basket-composition/basket-composition.module';
import { TasksModule } from '../tasks/tasks.module';
import { BasketWavesController } from './basket-waves.controller';
import { DeadlineProcessor } from './closing/deadline-processor.service';
import { WaveClosingRepository } from './closing/wave-closing.repository';
import { WaveClosingService } from './closing/wave-closing.service';
import { WaveDatesService } from './dates/wave-dates.service';
import { WaveNotifier } from './closing/wave-notifier';
import { WaveGenerationRepository } from './generation/wave-generation.repository';
import { WaveGenerator } from './generation/wave-generator.service';
import { WavePlanner } from './planning/wave-planner.service';
import { WavePlanningRepository } from './planning/wave-planning.repository';
import { WaveTasksQueryRepository } from './queries/wave-tasks-query.repository';
import { WavesQueryRepository } from './queries/waves-query.repository';
import { WavesService } from './queries/waves.service';
import { SchedulerTickService } from './scheduler/scheduler-tick.service';
import { WaveActionsService } from './wave-actions.service';
import { WavesController } from './waves.controller';

/**
 * Волны (BE-2.07, BE-2.08, BE-2.14): планировщик по расписаниям корзин, генератор волны
 * с заданиями, срок сбора и досрочное закрытие, API админки. Тик планировщика
 * (`SchedulerTickService`) запускает очередь BullMQ (модуль queue) или суперадмин вручную.
 */
@Module({
  imports: [TasksModule, BasketCompositionModule],
  controllers: [WavesController, BasketWavesController],
  providers: [
    WavePlanningRepository,
    WavePlanner,
    WaveGenerationRepository,
    WaveGenerator,
    WaveClosingRepository,
    WaveClosingService,
    WaveDatesService,
    WaveNotifier,
    DeadlineProcessor,
    SchedulerTickService,
    WavesQueryRepository,
    WaveTasksQueryRepository,
    WavesService,
    WaveActionsService,
  ],
  exports: [SchedulerTickService],
})
export class WavesModule {}
