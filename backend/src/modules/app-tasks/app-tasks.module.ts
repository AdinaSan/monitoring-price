import { TaskFinishRepository } from './task-finish.repository';
import { TaskFinishService } from './task-finish.service';
import { Module } from '@nestjs/common';
import { LocksModule } from '../locks/locks.module';
import { AppTasksController } from './app-tasks.controller';
import { AppTasksRepository } from './app-tasks.repository';
import { AppTasksService } from './app-tasks.service';
import { TakeConflicts } from './take-conflicts';
import { TaskReleaseService } from './task-release.service';
import { TaskTakeRepository } from './task-take.repository';
import { TaskTakeService } from './task-take.service';

/**
 * «Мои задания» Mini App (BE-3.01, BE-3.02): список заданий оператора и свободных маркетов,
 * взять и освободить маркет. Жизненный цикл блокировки — модуль locks.
 */
@Module({
  imports: [LocksModule],
  controllers: [AppTasksController],
  providers: [
    AppTasksRepository,
    AppTasksService,
    TaskTakeRepository,
    TakeConflicts,
    TaskTakeService,
    TaskReleaseService,
    TaskFinishRepository,
    TaskFinishService,
  ],
})
export class AppTasksModule {}
